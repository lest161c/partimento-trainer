// Is the data of a motet in order? Notes, church mode, chords read from the sound, lowest line, blocks and sections. SPEC-MOTET sections 3 and 6.
import { cmp, mod, add } from '../../shared/fraction.js';
import { METRES, RANGES } from '../../shared/constants.js';
import { degreePc, fifths, samePc } from '../../shared/pitch.js';
import { CHURCH_MODES, MOTET_BARS, MOTET_METRES, MOTET_VOICES, churchModeOf, churchSignature } from '../../shared/motet.js';
import { legalPlace, structure } from '../rules/structure.js';
import { expectedFigures } from '../rules/harmony.js';
import { nameOf, num } from './lines.js';

/** Liberties of Schütz and the rule that finds each. */
export const LIBERTIES = { diminished_fourth: 'melodic_leap', chromatic_step: 'chromatic_step', restruck_suspension: 'dissonance' };
const VALUES = ['4/1', '3/1', '2/1', '3/2', '1/1', '3/4', '1/2', '1/4'];
const sharp = (n) => ({ tonic: { step: 'FCGDAEB'[(((n + 1) % 7) + 7) % 7], alter: Math.floor((n + 1) / 7) }, mode: 'major' }); // the major key with this signature
/** Shape of the data; the usual rule judges all but the signature. */
export function shape(ex) {
  const list = structure(ex?.key?.tonic ? { ...ex, fifths: fifths(ex.key) } : ex), bad = (message, start = [0, 1]) => list.push({ rule: 'structure', severity: 'error', message, start, end: start, voices: [], notes: [], block: null });
  if (list.length) return list;
  if (!MOTET_VOICES.includes(ex.voices.length)) bad('A motet needs three or four voices');
  if (!ex.churchMode || !(ex.churchMode.name in CHURCH_MODES) || !ex.churchMode.final?.step) bad('The church mode is missing');
  const m = ex.motet, time = (x) => Array.isArray(x) && x.length === 2 && x.every(Number.isInteger) && x[1] > 0, voices = ex.voices.map((v) => v.id);
  if (!m || !Array.isArray(m.points) || !m.points.length || !Array.isArray(m.cadences)) { bad('The description of the points of imitation is missing'); return list; }
  m.points.forEach((p, i) => {
    if (!['imitation', 'block'].includes(p.kind) || !time(p.start) || !time(p.end) || cmp(p.start, p.end) >= 0 || !Array.isArray(p.entries) || !Array.isArray(p.subject)
      || p.entries.some((e) => !voices.includes(e.voice) || !time(e.start) || !Array.isArray(e.notes)) || (p.kind === 'imitation' && (!p.entries.length || !Number.isInteger(p.exact) || p.subject.some((s) => !Number.isInteger(s.step) || !time(s.dur))))) bad(`The description of point ${i + 1} is incomplete`);
  });
  m.cadences.forEach((c, i) => {
    let ok = time(c.start) && ['authentic', 'phrygian', 'plagal', 'evaded'].includes(c.kind) && c.roles && Array.isArray(c.stops) && Object.keys(c.roles).every((v) => voices.includes(v));
    try { degreePc(ex.key, c.degree); } catch { ok = false; }
    if (!ok) bad(`The description of cadence ${i + 1} is incomplete`);
  });
  if (m.liberties !== undefined && (!Array.isArray(m.liberties) || m.liberties.some((l) => typeof l?.note !== 'string' || !(l.kind in LIBERTIES)))) bad('The list of liberties is incomplete');
  if (!ex.form || !Array.isArray(ex.form.sections) || ex.form.sections.some((s) => !time(s.start) || !time(s.end))) bad('The sections of the form are missing');
  if (!Array.isArray(ex.lowest) || !ex.lowest.length || ex.lowest.some((n) => !time(n?.start) || !time(n?.dur) || n.dur[0] <= 0)) bad('The line of the lowest voice is missing');
  return list;
}

export function churchMode({ ex }, say) {
  const { name, final } = ex.churchMode, bad = (t) => say('church_mode', 'error', t, 0);
  if (ex.fifths !== churchSignature(name, final)) bad('The key signature does not belong to the church mode');
  if (!samePc(ex.key.tonic, final)) bad('The final of the mode is not the home note');
  if (ex.key.mode !== CHURCH_MODES[name].key) bad('The third over the final does not fit the church mode');
  if (ex.settings.motet && churchModeOf(ex.settings) !== name) bad('This is not the church mode that was chosen');
}
export function settings({ ex }, say) {
  const s = ex.settings, bad = (t) => say('settings_match', 'error', t, 0);
  if (!s.motet) bad('The settings of the motet are missing');
  if (!MOTET_BARS.includes(ex.bars) || !MOTET_METRES.includes(ex.metre)) bad('Length or metre is not one for motets');
  if (s.bars !== ex.bars || s.metre !== ex.metre || s.texture.voices !== ex.voices.length) bad('Length, metre or number of voices is not the one chosen');
  if (s.key.tonic !== ex.key.tonic.step + ({ '-1': 'b', 1: '#' }[ex.key.tonic.alter] ?? '')) bad('The final is not the one chosen');
  if (s.motet && ex.motet.manner !== s.motet.manner) bad('The manner is not the one chosen');
  if (ex.keys.length !== 1) bad('A motet has one key span for the whole piece');
}

/** Chords are read from the sound; the bass is the lowest sounding voice, whichever that is. */
export function harmony({ ex, view }, say) {
  const H = ex.harmonies, bad = (t, at, notes = []) => say('harmony_match', 'error', t, at, [], notes);
  const two = view.attacks.find((t) => view.sounding(t).length > 1) ?? 0, first = num(H[0].start);
  if (first > two + 2) bad('The harmonies begin too late: two voices sound already', two);
  for (const v of view.voices) for (const n of ex.notes[v]) {
    const t = num(n.start);
    if (t >= first && n.harmony === null) say('harmony_match', 'error', 'Note without a harmony', t, [v], [n]);
    if (t < first && (n.harmony !== null || (n.pitch && n.role !== 'solo'))) say('harmony_match', 'error', 'A note before the first harmony must be marked as solo', t, [v], [n]);
  }
  H.forEach((h, i) => {
    const start = num(h.start), end = start + num(h.dur), bass = degreePc(h.key, h.bass), tones = h.tones.map((d) => degreePc(h.key, d));
    const times = [start]; for (let t = (Math.floor(start / 2) + 1) * 2; t < end; t += 2) times.push(t); // the main beats inside a long harmony
    for (const t of times) {
      const all = view.sounding(t), low = view.lowest(t);
      if (!low) { if (t === start) bad('The harmony begins in a silence', t); continue; }
      const uppers = all.filter((n) => n !== low && !(n.midi === low.midi));
      if (!samePc(low.pitch, bass)) { bad(`The lowest voice has ${nameOf(low.pitch)} but the harmony says ${nameOf(bass)}`, t, [low]); break; }
      const wrong = uppers.find((n) => !samePc(n.pitch, bass) && !tones.some((x) => samePc(x, n.pitch)));
      if (wrong) { say('harmony_match', 'error', `${nameOf(wrong.pitch)} does not belong to the harmony`, t, [wrong.v], [wrong]); break; }
      const silent = t === start && all.length > 1 && tones.find((x) => !all.some((n) => samePc(n.pitch, x)));
      if (silent) bad(`${nameOf(silent)} is named but does not sound`, t);
    }
    const low = view.lowest(start), before = i ? view.lowest(num(H[i - 1].start)) : null;
    if (low && before && Boolean(h.held) !== (low.start < start && low.midi === before.midi && low.v === before.v) && !(h.held && low.midi === before.midi && low.start < start)) bad(h.held ? 'The bass is marked as held but is struck again' : 'The bass is held but not marked as held', start, [low]);
    const show = (list) => JSON.stringify(list.map((f) => [f.number, f.accidental]));
    const want = expectedFigures(h, H[i - 1], H[i + 1], sharp(ex.fifths)), bare = want.length === 2 && want[0].number === 4 && h.tones.length === 1 ? want.slice(1) : want; // a second alone may be written 2 or 4/2
    if (![show(want), show(bare)].includes(show(h.figures))) say('figures', 'error', 'The figures do not say what sounds', start);
  });
}

/** `lowest` is the figured bass for practice: at every moment the lowest note that sounds. */
export function lowestLine({ ex, view }, say) {
  const M = METRES[ex.metre], bad = (t, at, n) => say('lowest_line', 'error', t, at, [], n ? [n] : []);
  let t = [0, 1], prev = null, told = false;
  ex.lowest.forEach((n, i) => {
    const at = num(n.start), end = at + num(n.dur), bar = mod(n.start, M.bar);
    if (cmp(n.start, t) !== 0) bad('Gap in the line of the lowest voice', at, n);
    if (n.id !== `L${i + 1}`) bad('Wrong note id in the line of the lowest voice', at, n);
    if (!VALUES.includes(n.dur.join('/')) || cmp(add(bar, n.dur), M.bar) > 0 || !legalPlace(ex.metre, bar, n.dur)) bad('A note of the lowest line cannot be printed like this', at, n);
    if (Boolean(n.tieStop) !== Boolean(prev?.tieStart) || (n.tieStop && !(n.pitch && prev.pitch && samePc(n.pitch, prev.pitch) && n.pitch.octave === prev.pitch.octave))) bad('Broken tie in the line of the lowest voice', at, n);
    for (const x of [at, ...view.attacks.filter((a) => a > at && a < end), ...view.voices.flatMap((v) => view.lines[v].map((o) => o.end)).filter((a) => a > at && a < end)]) {
      const low = view.lowest(x);
      if (told || (low === null ? n.pitch === null : n.pitch && samePc(n.pitch, low.pitch) && n.pitch.octave === low.pitch.octave)) continue;
      told = true; bad('The line of the lowest voice does not follow the lowest note that sounds', x, n);
    }
    const low = view.lowest(at);
    if (n.pitch && low && !n.tieStop && low.start < at && prev?.pitch && num(prev.start) + num(prev.dur) === at && samePc(prev.pitch, n.pitch) && prev.pitch.octave === n.pitch.octave && !view.sounding(at).some((o) => o.midi === low.midi && o.start === at)) bad('The lowest line strikes a note again that is held', at, n);
    t = add(n.start, n.dur); prev = n;
  });
  if (cmp(t, ex.length) !== 0) bad('The line of the lowest voice does not fill the piece', num(t));
}

export function blocks({ ex }, say) {
  const B = ex.blocks, { points, cadences } = ex.motet, bad = (t, at) => say('blocks', 'error', t, at);
  if (B.some((b) => b.id !== '')) bad('A part of a motet is named as a building block', 0);
  const own = B.filter((b) => /^Point \d+/.test(b.label)), closes = B.filter((b) => / on [A-G][#b]?$/.test(b.label));
  if (own.length + closes.length !== B.length) bad('A part has a name that is neither a point nor a cadence', num((B.find((b) => !own.includes(b) && !closes.includes(b))).start));
  if (own.length !== points.length) bad('The labels do not name every point of imitation once', 0);
  points.forEach((p, i) => { const b = own.find((x) => Number(/\d+/.exec(x.label)[0]) === i + 1); if (own.length === points.length && (!b || Math.abs(num(b.start) - num(p.start)) >= 4)) bad(`Point ${i + 1} does not begin where its label stands`, num(p.start)); });
  const used = new Set();
  for (const c of cadences) {
    const pc = nameOf(degreePc(ex.key, c.degree)), t = num(c.start), b = closes.find((x) => !used.has(x) && x.label.endsWith(` on ${pc}`) && num(x.start) <= t && num(x.end) >= t);
    if (b) used.add(b); else if (c.kind !== 'evaded') bad(`The cadence on ${pc} has no label`, t);
  }
  for (const b of closes) if (!used.has(b)) bad('A label names a cadence that is not described', num(b.start));
  const S = ex.form.sections;
  if (S.length !== points.length || S.some((s, i) => s.letter !== String(i + 1))) bad('The form does not have one section for each point', 0);
  else S.forEach((s, i) => {
    if (cmp(s.start, i ? S[i - 1].end : [0, 1]) !== 0) bad('The sections do not follow each other', num(s.start));
    if (Math.abs(num(s.start) - num(points[i].start)) >= 4) bad(`Section ${i + 1} does not begin with its point`, num(s.start));
  });
  if (S.length && cmp(S.at(-1).end, ex.length) !== 0) bad('The sections do not fill the piece', num(S.at(-1).end));
}
export function range({ view }, say) {
  for (const v of view.voices) {
    const l = view.lines[v]; if (!l.length) { say('range', 'error', 'Voice without a note', 0, [v]); continue; }
    for (const n of l) if (n.midi < RANGES[v][0] || n.midi > RANGES[v][1]) say('range', 'error', `Note too ${n.midi < RANGES[v][0] ? 'low' : 'high'}`, n.start, [v], [n]);
    const top = l.reduce((a, n) => (n.midi > a.midi ? n : a)), low = l.reduce((a, n) => (n.midi < a.midi ? n : a)), size = top.midi - low.midi;
    if (size > 17) say('range', 'warning', 'The voice covers more than an octave and a fourth', top.start, [v], [top, low]);
    if (size < 7 && l.length > 15) say('range', 'warning', 'The voice stays within less than a fifth', 0, [v]);
  }
}
export const SHAPE = [[['church_mode'], churchMode], [['settings_match'], settings], [['harmony_match', 'figures'], harmony], [['lowest_line'], lowestLine], [['blocks'], blocks], [['range'], range]];
