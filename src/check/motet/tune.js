// Only for a motet over a tune (manner praetorius): is the tune one, are the long notes the tune, do the motifs come from its lines?
// SPEC-MOTET.md section 5. Everything is read from the notes; `exercise.motet.tune`, `cantus` and the lines named in `points` are the claims.
import { degreePc, signatureAlter } from '../../shared/pitch.js';
import { choraleOf } from '../../shared/chorales.js';
import { num } from './lines.js';

const mod7 = (n) => ((n % 7) + 7) % 7, LETTERS = 'CDEFGAB';
export const overTune = (ex) => ex.motet.manner === 'praetorius';
const sum = (l) => l.reduce((a, b) => a + b, 0);

function tune({ ex }, say) {
  if (!overTune(ex)) return;
  const L = ex.motet.tune?.lines, bad = (t, s = 'error') => say('tune', s, t, 0), chorale = choraleOf(ex.settings);
  if (chorale || ex.motet.tune?.chorale) { given(ex, chorale, bad); return; }
  if (!Array.isArray(L) || L.length < 2 || L.length > 4) { bad('A chorale motet needs a tune of two to four lines'); return; }
  for (const [i, l] of L.entries()) {
    if (!Array.isArray(l.steps) || !Array.isArray(l.lengths) || l.steps.length < 4 || l.steps.length !== l.lengths.length || !l.lengths.every((x) => x > 0)) { bad(`Line ${i + 1} of the tune is incomplete`); return; }
    const goal = degreePc(ex.key, l.close), end = mod7(LETTERS.indexOf(ex.key.tonic.step) + l.steps.at(-1));
    if (LETTERS.indexOf(goal.step) !== end) bad(`Line ${i + 1} of the tune does not end where it says`);
    if (l.lengths.at(-1) < Math.max(...l.lengths)) bad(`Line ${i + 1} of the tune has no long note at its end`, 'warning');
    const moves = l.steps.slice(1).map((x, k) => Math.abs(x - l.steps[k])); if (moves.some((x) => x > 4 && x !== 7)) bad(`Line ${i + 1} of the tune has a leap that is hard to sing`);
  }
  const moves = L.flatMap((l) => l.steps.slice(1).map((x, k) => Math.abs(x - l.steps[k]))), all = L.flatMap((l) => l.steps);
  if (moves.filter((x) => x < 2).length < moves.length * 0.6) bad('The tune leaps more than it steps', 'warning');
  if (Math.max(...all) - Math.min(...all) > 9) bad('The tune is too wide for one voice', 'warning');
  if (mod7(L.at(-1).steps.at(-1)) !== 0) bad('The tune does not end on the final');
  if (new Set(L.map((l) => l.steps.slice(0, 4).map((x) => x - l.steps[0]).join())).size < L.length) bad('Two lines of the tune begin alike', 'warning');
}

/** The tune of a real chorale: the lines from the first on, none left out, each note and each length as in the catalogue, the last one on the final. */
function given(ex, chorale, bad) {
  const { lines: L, names, chorale: id } = ex.motet.tune ?? {};
  if (!chorale || id !== chorale.id) { bad('The piece does not have the chorale that was chosen'); return; }
  if (ex.churchMode.name !== chorale.mode) bad('The piece is not in the mode of its chorale');
  if (!Array.isArray(L) || !L.length || L.length > chorale.lines.length) { bad('The lines of the chorale are missing'); return; }
  L.forEach((l, i) => {
    const want = chorale.lines[i]; if (names?.[i] !== want.name) bad(`Line ${i + 1} is not the one that follows in the chorale`);
    if (String(l.steps) !== String(want.steps)) bad(`Line ${i + 1} does not have the notes of the chorale`);
    if (String(l.lengths) !== String(want.lengths)) bad(`Line ${i + 1} does not have the lengths of the chorale`);
  });
  if (mod7(L.at(-1).steps.at(-1)) !== 0) bad('The tune does not end on the final');
}

/** A line of the tune in one voice: every pitch, every length times the factor. Only at the clausula may the last lengths change, never their sum by more than a beat. */
function cantus({ ex, view }, say) {
  if (!overTune(ex)) return;
  const chorale = choraleOf(ex.settings), L = ex.motet.tune?.lines ?? [], C = ex.motet.cantus ?? [], bad = (t, at, v = [], n = []) => say('cantus_firmus', 'error', t, at, v, n);
  for (const c of C) {
    const t = num(c.start), whole = L[c.line], l = whole && { steps: whole.steps.slice(c.from ?? 0), lengths: whole.lengths.slice(c.from ?? 0) }, line = view.lines[c.voice] ?? [], i = line.findIndex((n) => n.start === t), own = i < 0 ? [] : line.slice(i, i + c.notes.length);
    if (!l || l.steps.length < 4 || own.length !== l.steps.length || own.some((n, k) => n.id !== c.notes[k] || (k && !n.prev))) { bad('The tune is announced, but its notes are not there', t, [c.voice], own); continue; }
    const base = own[0].dia - l.steps[0], final = LETTERS.indexOf(ex.key.tonic.step); if (mod7(base - final) !== 0) bad('The tune is not at its own pitch', t, [c.voice], [own[0]]);
    const signs = chorale?.lines[c.line]?.signs.slice(c.from ?? 0), plain = (n) => n.alter - signatureAlter(ex.fifths, n.pitch.step), lead = own.at(-1).dia > own.at(-2).dia ? own.length - 2 : -1;
    const wrong = own.find((n, k) => n.dia - base !== l.steps[k] || (signs && k !== lead && plain(n) !== signs[k])); if (wrong) { bad('The long notes are not those of the tune', wrong.start, [c.voice], [wrong]); continue; }
    const want = l.lengths.map((x, k) => (chorale && !k && !c.from && x < 1 && c.factor === 1 ? 1 : x * c.factor)), last = want.length - 1, rise = own.at(-1).dia > own.at(-2).dia, from = last - (rise ? 2 : 1), off = own.findIndex((n, k) => k < from && n.dur !== want[k]);
    if (off >= 0) bad('A note of the tune has not its length', own[off].start, [c.voice], [own[off]]);
    const change = sum(own.slice(from, last).map((n) => n.dur)) - sum(want.slice(from, last)); if (change < 0 || change > (c.factor > 1 ? 0 : 1)) bad('The tune loses its measure at the close', own[from].start, [c.voice], own.slice(from));
    if (c.factor > 1) {
      const to = own.at(-1).start, others = view.voices.filter((v) => v !== c.voice).flatMap((v) => view.lines[v].filter((n) => n.start >= t && n.start < to)), mean = (to - t) / last, theirs = sum(others.map((n) => n.dur)) / (others.length || 1), block = ex.motet.points.some((p) => p.kind === 'block' && num(p.start) === t);
      if (!block && mean < theirs * 1.4) say('cantus_firmus', 'warning', 'The long notes are hardly longer than those of the other voices', t, [c.voice]);
      if (own[0].back && own[0].prev) say('cantus_firmus', 'warning', 'The voice with the long notes does not rest before them', t, [c.voice], [own[0]]);
    }
  }
  if (!C.some((c) => c.factor >= 2)) bad('No line of the tune is in long notes', 0);
  const end = C.reduce((a, c) => (!a || num(c.start) > num(a.start) ? c : a), null);
  if (end && (end.line !== L.length - 1 || end.factor < 2)) bad('The piece does not end with the last line of the tune in long notes or in chords', num(end.start));
}

/** The motif of a point is the head of a line: its steps, and its rhythm but for the first and the last note. */
function heads({ ex, view }, say) {
  if (!overTune(ex)) return;
  const chorale = choraleOf(ex.settings), L = ex.motet.tune?.lines ?? [], P = ex.motet.points, used = new Set(), bad = (t, at, v = [], n = []) => say('tune_head', 'error', t, at, v, n);
  P.forEach((p, i) => {
    const t = num(p.start), l = L[p.line]; if (!l) { bad('This point does not say from which line it comes', t); return; }
    used.add(p.line); if (i && p.line < P[i - 1].line) bad('The lines of the tune are not in order', t);
    if (p.kind === 'block') { if (!(ex.motet.cantus ?? []).some((c) => c.line === p.line && num(c.start) === t && c.voice === ex.voices[0].id)) bad('The chords do not carry the tune in the top voice', t); return; }
    if (p.subject.some((s, k) => s.step !== l.steps[k] - l.steps[0])) bad('The motif is not the head of its line', t);
    const slow = chorale && num(p.subject[1].dur) === 2 * l.lengths[1] ? 2 : 1; // a line of a real chorale that goes across the beat is imitated in its long values
    if (!p.rise && p.subject.some((s, k) => k && k < p.subject.length - 1 && num(s.dur) !== l.lengths[k] * slow)) bad('The motif does not have the rhythm of its line', t);
    if (p.rise) { // at least two voices sing it three times, each time a step further
      const n = p.subject.length, climbs = p.entries.filter((e) => { const line = view.lines[e.voice], k = line.findIndex((x) => x.start === num(e.start)); return k >= 0 && [1, 2].every((r) => p.subject.every((s, j) => { const x = line[k + r * n + j]; return x && x.dia - line[k].dia === s.step + r * p.rise; })); });
      if (climbs.length < 2) bad('The motif is said to climb step by step in two voices, but it does not', t);
    }
  });
  L.forEach((_, i) => { if (!used.has(i)) bad(`Line ${i + 1} of the tune is not used`, 0); });
}
export const TUNE = [[['tune'], tune], [['cantus_firmus'], cantus], [['tune_head'], heads]];
