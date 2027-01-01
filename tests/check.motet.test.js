// The judge of motets: one small motet written by hand that must pass, and one damage for every rule that must be found.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkMotet, MOTET_RULE_IDS } from '../src/check/motet.js';
import { check, RULE_IDS } from '../src/check/index.js';
import { figuresFor } from '../src/engine/figures.js';
import { frac } from '../src/shared/fraction.js';
import { churchName, churchSignature } from '../src/shared/motet.js';
import { degreePc, dia, midi, pcDegree } from '../src/shared/pitch.js';

const D = { step: 'D', alter: 0 }, n16 = (x) => frac(Math.round(x * 16), 16), num = (f) => f[0] / f[1];
const P = (s) => { const m = /^([A-G])([#b]*)(\d)$/.exec(s); return { step: m[1], alter: m[2].startsWith('#') ? m[2].length : -m[2].length, octave: +m[3] }; };
// D Dorian, three voices, 12 bars; note:quarters, bars are only for the eye. Written for this test.
const LINES = {
  S: 'r:12 | A4:2 C5:2 | B4:1 C5:1 D5:1 E5:1 | D5:1 C5:2 B4:1 | C5:3 B4:1 | A4:3 C5:3 E5:2 | D5:1 E5:1 D5:3 C#5:1 D5:6',
  A: 'D4:2 F4:2 | E4:1 F4:1 G4:1 A4:1 | G4:2 F4:1 E4:2 D4:1 E4:4 G4:2 D4:1 F4:1 D4:2 | C4:2 r:2 | D4:2 F4:2 | E4:1 F4:1 G4:1 A4:2 G4:1 F4:2 | E4:2 D4:4 F#4:2',
  B: 'r:4 | A2:2 C3:2 | B2:1 C3:1 D3:1 E3:1 | F3:2 A3:2 | G3:1 A3:1 B3:1 C4:1 | B3:1 A3:1 G3:2 | C3:2 E3:1 G3:1 | F3:2 D3:1 r:1 | A2:2 C3:2 | B2:1 C3:1 D3:2 | A2:2 D3:2 | G3:2 D3:2',
};
const SUBJECT = [[0, 2], [2, 2], [1, 1], [2, 1], [3, 1], [4, 1]];
const FACTS = {
  points: [{ kind: 'imitation', start: 0, end: 42, exact: 5, subject: SUBJECT, entries: [['A', 0], ['B', 4], ['S', 12], ['A', 28], ['B', 32]] }],
  cadences: [{ start: 24, degree: '7', kind: 'authentic', roles: { S: 'cantizans', A: 'tenorizans', B: 'bassizans' }, stops: ['A'] }, { start: 42, degree: '1', kind: 'authentic', roles: { S: 'cantizans', A: 'tenorizans', B: 'bassizans' }, stops: [] }],
};
/** Printable pieces of a span: cut at bar lines and, unless it begins on the first beat, in the middle of the bar. */
function cut(at, dur) {
  const out = [];
  while (dur > 0) {
    const pos = at % 4, room = pos === 0 || pos >= 2 ? 4 - pos : dur <= 2 - pos ? dur : 2 - pos;
    const d = [4, 3, 2, 1.5, 1, 0.5, 0.25].find((x) => x <= Math.min(dur, room) && (Number.isInteger(at) || x <= 0.5));
    out.push([at, d]); at += d; dur -= d;
  }
  return out;
}
const read = (text) => { let at = 0; return text.split(/\s+/).filter((w) => w !== '|').map((w) => { const [p, d] = w.split(':'), x = { at, dur: +d, pitch: p === 'r' ? null : P(p) }; at += +d; return x; }); };
const write = (id, segs, tag) => segs.flatMap((s) => cut(s.at, s.dur).map(([at, d], i, all) => ({ id: '', start: n16(at), dur: n16(d), pitch: s.pitch, tieStart: Boolean(s.pitch) && i < all.length - 1, tieStop: Boolean(s.pitch) && i > 0, ...tag(at, s) }))).map((n, i) => ({ ...n, id: `${id}${i + 1}` }));
/** Lines and facts -> exercise. Harmonies, figures and the lowest line are read from the sound here, not by the program. */
function build({ lines = {}, facts = (f) => f, mode = 'dorian', manner = 'palestrina', final = D, key = 'minor' } = {}) {
  const text = { ...LINES, ...lines }, ids = ['S', 'A', 'T', 'B'].filter((v) => text[v]), segs = Object.fromEntries(ids.map((v) => [v, read(text[v])])), length = 48, home = { tonic: final, mode: key };
  const sound = (v, t) => segs[v].find((x) => x.at <= t && x.at + x.dur > t), low = (t) => ids.map((v) => sound(v, t)).filter((x) => x.pitch).sort((a, b) => midi(a.pitch) - midi(b.pitch))[0];
  const F = facts(structuredClone(FACTS)), H = [], fifths = churchSignature(mode, final);
  for (let t = 0; t < length; t++) {
    const all = ids.map((v) => sound(v, t)).filter((x) => x.pitch).sort((a, b) => midi(a.pitch) - midi(b.pitch));
    if (!all.length || (!H.length && all.length < 2)) continue;
    const bass = pcDegree(home, all[0].pitch), tones = [...new Set(all.slice(1).map((x) => pcDegree(home, x.pitch)))]; if (!tones.length) tones.push(bass);
    if (H.at(-1)?.sound === all.map((x) => midi(x.pitch)).join()) { H.at(-1).dur++; continue; }
    H.push({ at: t, dur: 1, bass, tones, held: Boolean(H.length) && all[0].at < t && all[0] === low(H.at(-1).at), sound: all.map((x) => midi(x.pitch)).join() });
  }
  const harmonies = H.map((h, i) => ({ id: `h${i + 1}`, start: n16(h.at), dur: n16((H[i + 1]?.at ?? length) - h.at), block: 0, key: home, bass: h.bass, tones: h.tones, held: h.held, figures: [] }));
  harmonies.forEach((h, i) => { h.figures = figuresFor(home, h, harmonies[i - 1], harmonies[i + 1], home, fifths); });
  const tag = (at, s) => { const h = harmonies.findLast((x) => num(x.start) <= at); return { harmony: h?.id ?? null, role: s.pitch ? (h ? 'chord' : 'solo') : 'rest' }; };
  const notes = Object.fromEntries(ids.map((v) => [v, write(v, segs[v], tag)])), L = [];
  for (let t = 0; t < length; t += 0.25) { const x = low(t), l = L.at(-1); if (l && (x ?? null) === l.of) l.dur += 0.25; else L.push({ at: t, dur: 0.25, pitch: x?.pitch ?? null, of: x ?? null }); }
  const attacks = (v, t, n) => notes[v].filter((x) => x.pitch && !x.tieStop && num(x.start) >= t).slice(0, n).map((x) => x.id);
  const name = (d) => { const p = degreePc(home, d); return p.step + ({ '-1': 'b', 1: '#' }[p.alter] ?? ''); };
  const block = (label, start, end) => ({ id: '', variant: '', role: 'drill', label, start: n16(start), end: n16(end), key: home, relation: 'i', drilled: false, answerOf: null });
  const blocks = [...F.points.map((p, i) => block(`Point ${i + 1}`, p.start, p.end)), ...F.cadences.map((c) => block(`Cadence on ${name(c.degree)}`, c.start - 2, Math.min(length, c.start + 2)))].sort((a, b) => num(a.start) - num(b.start)).map((b, index) => ({ index, ...b }));
  return { version: 1, id: 'pt-test', title: `Motet in ${churchName({ name: mode, final })}`, attempt: 0, metre: '2/2', bars: 12, length: n16(length), key: home, fifths, tempo: { beat: [2, 1], bpm: 60 },
    settings: { version: 1, key: { tonic: final.step, mode: key }, language: 'renaissance', metre: '2/2', bars: 12, style: 'ren_motet', blocks: [], modulation: { enabled: false }, texture: { voices: ids.length }, form: { id: 'points' }, motet: { churchMode: mode, manner } },
    voices: ids.map((id) => ({ id, staff: 'TB'.includes(id) ? 2 : 1 })), notes, harmonies, blocks, keys: [{ key: home, relation: 'i', start: [0, 1], end: n16(length), pivot: null, confirmedBy: null }], plan: { frameBars: 12, items: [], dropped: [] },
    churchMode: { name: mode, final }, lowest: write('L', L, tag), form: { id: 'points', sections: F.points.map((p, i) => ({ letter: String(i + 1), start: n16(i ? p.start : 0), end: n16(F.points[i + 1]?.start ?? length) })), phrases: [] },
    motet: { manner, points: F.points.map((p) => ({ ...p, start: n16(p.start), end: n16(p.end), subject: p.subject.map(([step, d]) => ({ step, dur: n16(d) })), entries: p.entries.map(([voice, t, n = p.exact]) => ({ voice, start: n16(t), notes: attacks(voice, t, n) })) })), cadences: F.cadences.map((c) => ({ ...c, start: n16(c.start) })) } };
}
/** Replaces the notes of one voice from quarter `from` on by the given text of the same length. */
function put(...changes) {
  const lines = {};
  for (const [v, from, text] of changes) {
    const old = read(lines[v] ?? LINES[v] ?? 'r:48'), neu = read(text).map((x) => ({ ...x, at: x.at + from })), to = from + neu.reduce((s, x) => s + x.dur, 0), out = [];
    for (const x of old) { if (x.at < from) out.push({ ...x, dur: Math.min(x.dur, from - x.at) }); if (x.at + x.dur > to && x.at + x.dur > from) { const at = Math.max(x.at, to); if (at > x.at || x.at >= to) out.push({ ...x, at, dur: x.at + x.dur - at }); } }
    lines[v] = [...out, ...neu].sort((a, b) => a.at - b.at).map((x) => `${x.pitch ? x.pitch.step + (x.pitch.alter > 0 ? '#' : 'b').repeat(Math.abs(x.pitch.alter)) + x.pitch.octave : 'r'}:${x.dur}`).join(' ');
  }
  return lines;
}
const damage = (...changes) => build({ lines: put(...changes) });
const edit = (fn, options) => { const e = build(options); fn(e); return e; };
const claim = (fn, lines) => build({ lines, facts: (f) => { fn(f); return f; } });

const show = (r) => r.findings.map((f) => `${f.severity} ${f.rule}: ${f.message}`).join('\n');
test('the motet written by hand has no finding', () => {
  const r = checkMotet(build());
  assert.equal(show(r), ''); assert.ok(r.ok); assert.deepEqual(r.rulesRun, MOTET_RULE_IDS);
});

const firstNote = (e, v, t) => e.notes[v].find((n) => num(n.start) === t);
/** The motet with a passage in chords in bars 8 and 9 after a full stop. */
const chords = ([B], A = 'F4:2 F4:2 D4:2 E4:2', S = 'A4:2 A4:2 B4:2 C5:2') => build({ lines: put(['S', 27, `r:1 ${S}`], ['A', 26, `r:2 ${A}`], ['B', 27, `r:1 ${B}`]),
  facts: (f) => { const p = f.points[0]; p.entries = p.entries.slice(0, 3); p.end = 27; f.points.push({ kind: 'block', start: 28, end: 36, exact: 0, subject: [], entries: [] }); return f; } });
// rule, severity, words of the message, damaged motet
const CASES = [
  ['structure', 'error', 'hides|unprintable|Gap|fill', () => edit((e) => { e.notes.S.pop(); })],
  ['structure', 'error', 'Tie from', () => edit((e) => { e.notes.S.find((n) => n.tieStop).tieStop = false; })],
  ['structure', 'error', 'should be A2', () => edit((e) => { e.notes.A[1].id = 'A9'; })],
  ['structure', 'error', 'crosses a bar line', () => edit((e) => { const n = e.notes.S.find((x) => num(x.start) === 14); n.dur = [3, 1]; })],
  ['structure', 'error', 'church mode is missing', () => edit((e) => { delete e.churchMode; })],
  ['structure', 'error', 'description of the points', () => edit((e) => { delete e.motet; })],
  ['structure', 'error', 'point 1 is incomplete', () => edit((e) => { delete e.motet.points[0].exact; })],
  ['structure', 'error', 'cadence 2 is incomplete', () => edit((e) => { e.motet.cadences[1].kind = 'half'; })],
  ['structure', 'error', 'lowest voice is missing', () => edit((e) => { delete e.lowest; })],
  ['structure', 'error', 'Gap before harmony', () => edit((e) => { e.harmonies.splice(4, 1); for (const v of 'SAB') for (const n of e.notes[v]) if (n.harmony === 'h5') n.harmony = null; })],
  ['church_mode', 'error', 'signature', () => edit((e) => { e.fifths = -1; })],
  ['church_mode', 'error', 'not the church mode that was chosen', () => edit((e) => { e.settings.motet.churchMode = 'aeolian'; })],
  ['church_mode', 'error', 'final of the mode', () => edit((e) => { e.churchMode.final = { step: 'E', alter: 0 }; })],
  ['settings_match', 'error', 'number of voices', () => edit((e) => { e.settings.texture.voices = 4; })],
  ['settings_match', 'error', 'manner', () => edit((e) => { e.motet.manner = 'schuetz'; })],
  ['harmony_match', 'error', 'lowest voice has', () => edit((e) => { e.harmonies[3].bass = '2'; })],
  ['harmony_match', 'error', 'does not belong', () => edit((e) => { e.harmonies[6].tones = ['4']; })],
  ['harmony_match', 'error', 'named but does not sound', () => edit((e) => { e.harmonies[6].tones.push('b2'); })],
  ['harmony_match', 'error', 'held', () => edit((e) => { e.harmonies[4].held = !e.harmonies[4].held; })],
  ['harmony_match', 'error', 'marked as solo', () => edit((e) => { e.notes.A[0].role = 'chord'; })],
  ['figures', 'error', 'figures', () => edit((e) => { e.harmonies.find((h) => h.figures.length).figures = []; })],
  ['lowest_line', 'error', 'follow the lowest', () => edit((e) => { e.lowest[8].pitch = P('D4'); })],
  ['lowest_line', 'error', 'Gap', () => edit((e) => { e.lowest.splice(3, 1); })],
  ['blocks', 'error', 'has no label', () => edit((e) => { e.blocks[1].label = 'Cadence on G'; })],
  ['blocks', 'error', 'building block', () => edit((e) => { e.blocks[1].id = 'cad_simple'; })],
  ['blocks', 'error', 'one section', () => edit((e) => { e.form.sections[0].letter = 'A'; })],
  ['range', 'error', 'too low', () => damage(['B', 40, 'A1:2 D2:2'], ['B', 44, 'G2:2 D2:2'], ['B', 46, 'Bb1:2'])],
  ['parallel_fifths', 'error', 'Parallel fifths', () => damage(['A', 20, 'G4:1 F4:1'])],
  ['parallel_octaves', 'error', 'Parallel octaves', () => damage(['S', 37, 'C5:1'])],
  ['parallel_octaves', 'error', 'Parallel unisons', () => damage(['S', 36, 'A4:1 G4:1 F4:3'])],
  ['parallel_octaves', 'warning', 'Consecutive octaves', () => damage(['B', 44, 'G2:2'], ['A', 44, 'G4:2'])],
  ['parallel_fifths', 'warning', 'Hardly hidden parallel fifths', () => damage(['A', 20, 'G4:0.5 E4:0.5 F4:1'])],
  ['dissonance', 'error', 'struck together', () => damage(['B', 14, 'D3:2'])],
  ['dissonance', 'error', 'Fourth against the lowest voice', () => damage(['B', 28, 'E3:2'])],
  ['dissonance', 'error', 'weak beat', () => damage(['B', 29, 'G3:1'])],
  ['dissonance', 'error', 'resolve down by step', () => damage(['A', 13, 'F4:1'])],
  ['dissonance', 'error', 'short note', () => damage(['S', 14, 'C5:0.5 F5:0.5 C5:1'])],
  ['dissonance', 'error', 'too long', () => damage(['A', 11, 'E4:4 D4:1 E4:2'], ['B', 12, 'F3:4'])],
  ['dissonance', 'warning', 'struck again', () => damage(['A', 11, 'E4:1 E4:1'])],
  ['dissonance', 'warning', 'upper neighbour', () => damage(['A', 8, 'G4:0.5 A4:0.5 G4:1'], ['B', 8, 'B2:2'])],
  ['melodic_leap', 'error', 'tritone', () => damage(['S', 28, 'F4:3'])],
  ['melodic_leap', 'error', 'seventh', () => damage(['B', 27, 'G2:1'], ['B', 28, 'F3:2'])],
  ['melodic_leap', 'error', 'major sixth', () => damage(['B', 26, 'A3:1'])],
  ['melodic_leap', 'error', 'minor sixth', () => damage(['A', 26, 'C5:1 E4:1'])],
  ['melodic_leap', 'error', 'more than an octave', () => damage(['S', 46, 'F#6:2'])],
  ['melodic_leap', 'error', 'augmented second', () => damage(['A', 22, 'G#4:2'])],
  ['leap_turn', 'warning', 'leaps on', () => damage(['B', 40, 'D3:2 A3:2 D4:2'])],
  ['chromatic_step', 'warning', 'Chromatic step', () => damage(['A', 30, 'F4:1 F#4:1'])],
  ['chromatic_step', 'error', 'Two chromatic steps', () => damage(['S', 24, 'C5:1 C#5:1 C5:1'])],
  ['eighth_leap', 'error', 'Leap up from an eighth', () => damage(['A', 38, 'F4:0.5 A4:0.5 F4:1'])],
  ['eighth_leap', 'warning', 'reached by a leap', () => damage(['A', 38, 'D4:1 F4:0.5 E4:0.5'])],
  ['sixteenths', 'error', 'by step', () => damage(['A', 38, 'F4:1 A4:0.25 D4:0.25 F4:0.5'])],
  ['sixteenths', 'error', 'Single sixteenth', () => damage(['A', 38, 'F4:1 G4:0.25 F4:0.75'])],
  ['voice_crossing', 'warning', 'crossed', () => damage(['A', 24, 'F5:16'])],
  ['false_relation', 'warning', 'natural and altered', () => damage(['A', 22, 'F4:2'], ['S', 24, 'F#5:1'])],
  ['ficta', 'warning', 'Raised note', () => damage(['A', 10, 'F#4:1'])],
  ['ficta', 'warning', 'Lowered note', () => damage(['S', 26, 'C5:1 Eb5:1'], ['B', 26, 'C3:1 G3:1'])],
  ['ficta', 'error', 'foreign', () => edit((e) => { firstNote(e, 'S', 27).pitch = P('Bbb4'); })],
  ['role', 'warning', 'not dissonant with any voice', () => edit((e) => { firstNote(e, 'S', 14).role = 'suspension'; })],
  // the finish: right in every interval, and still a fault
  ['late_stop', 'warning', 'wander on', () => damage(['S', 24, 'C5:2 r:2'], ['B', 24, 'C3:2 r:2'], ['A', 24, 'C4:2 D4:1 r:1'])],
  ['late_stop', 'warning', 'Fewer than three', () => damage(['S', 26, 'r:2'], ['A', 25, 'r:1'], ['B', 26, 'r:2'])],
  ['block_opening', 'warning', 'root position', () => chords(['A3:2 D3:2 G3:2 C3:2'])],
  ['block_bass', 'warning', 'only moves by step', () => chords(['D3:1 E3:1 F3:1 E3:1 D3:1 E3:1 F3:2'], 'F4:1 G4:1 A4:1 G4:1 F4:1 G4:1 A4:2', 'A4:1 B4:1 C5:1 B4:1 A4:1 B4:1 C5:2')],
  ['block_diminished', 'warning', 'Diminished', () => chords(['D3:2 D3:2 G3:2 C3:2'], 'F4:2 F4:2 D4:2 E4:2', 'A4:2 B4:2 B4:2 C5:2')],
  ['tritone_sound', 'warning', 'tritone', () => damage(['S', 16, 'B4:4 B4:4'], ['A', 16, 'F4:4 F4:4'], ['B', 16, 'D3:4 G3:4'])],
  ['phrase_top', 'warning', 'top note', () => damage(['S', 27, 'F5:1 r:8'])],
  ['early_leave', 'warning', 'beat before', () => damage(['B', 22, 'G3:1 r:3'])],
  ['one_note', 'warning', 'same note', () => damage(['S', 30, 'A4:2'], ['A', 30, 'A4:2'], ['B', 30, 'A3:2'])],
  ['same_pair', 'warning', 'same two voices', () => claim((f) => { f.cadences.splice(1, 0, { ...f.cadences[0], start: 32 }); })],
  ['last_leap', 'warning', 'into the last chord', () => damage(['A', 42, 'D4:2 B3:2'])],
  ['role', 'warning', 'already a dissonance', () => { const e = damage(['A', 14, 'F4:4'], ['B', 14, 'G3:2 F3:1 A3:1']); firstNote(e, 'A', 14).role = 'suspension'; return e; }],
  ['role', 'warning', 'does not fall by step', () => { const e = damage(['S', 23, 'A4:1']); firstNote(e, 'S', 21).role = 'suspension'; return e; }],
  // what the piece says about itself
  ['imitation', 'error', 'rhythm of the motif', () => damage(['S', 12, 'A4:1.5 C5:2.5'])],
  ['imitation', 'error', 'steps of the motif', () => damage(['S', 14, 'E5:2'])],
  ['imitation', 'error', 'no note begins', () => edit((e) => { e.motet.points[0].entries[2].start = [13, 1]; })],
  ['imitation', 'error', 'notes named', () => edit((e) => { e.motet.points[0].entries[2].notes[1] = 'S9'; })],
  ['imitation', 'error', 'not the motif that is announced', () => claim((f) => { f.points[0].subject = f.points[0].subject.map(([s, d], i) => [i === 1 ? 3 : s, d]); })],
  ['imitation', 'error', 'Fewer than four', () => claim((f) => { f.points[0].exact = 3; })],
  ['imitation', 'error', 'announced in chords', () => claim((f) => { f.points.push({ kind: 'block', start: 32, end: 42, exact: 0, subject: [], entries: [] }); })],
  ['entry_pitch', 'error', 'fourth or fifth', () => build({ lines: put(['A', 0, 'B3:2 D4:2 C4:1 D4:1 E4:1 F4:1']) })],
  ['entry_distance', 'warning', 'even number', () => build({ lines: put(['B', 4, 'r:1 A2:2 C3:2 B2:1 C3:1 D3:1']), facts: (f) => { f.points[0].entries[1][1] = 5; return f; } })],
  ['entry_distance', 'error', 'same moment', () => build({ lines: put(['B', 0, 'D3:2 F3:2 E3:1 F3:1 G3:1 A3:1']), facts: (f) => { f.points[0].entries[1][1] = 0; return f; } })],
  ['entry_rest', 'error', 'does not rest', () => damage(['A', 24, 'C4:4'])],
  ['entry_texture', 'error', 'All voices stop', () => damage(['S', 28, 'r:8'], ['B', 28, 'r:4'])],
  ['entries_count', 'error', 'does not pass', () => claim((f) => { f.points[0].entries = f.points[0].entries.filter(([v]) => v !== 'S'); })],
  ['entries_count', 'warning', 'Too few entries', () => claim((f) => { f.points[0].entries.pop(); })],
  ['new_motif', 'error', 'earlier one', () => claim((f) => { const p = f.points[0]; f.points.push({ ...p, start: 28, entries: p.entries.splice(3) }); })],
  ['cadence_claim', 'error', 'upper line of the cadence', () => claim((f) => { f.cadences[0].roles = { S: 'tenorizans', A: 'cantizans', B: 'bassizans' }; })],
  ['cadence_claim', 'error', 'leading note is not raised', () => damage(['S', 41, 'C5:1'])],
  ['cadence_claim', 'error', 'Phrygian', () => claim((f) => { f.cadences[0].kind = 'phrygian'; })],
  ['cadence_claim', 'error', 'arrives in full', () => claim((f) => { f.cadences[0].kind = 'evaded'; })],
  ['cadence_claim', 'error', 'plagal', () => claim((f) => { f.cadences[1].kind = 'plagal'; })],
  ['cadence_claim', 'error', 'should rest', () => claim((f) => { f.cadences[0].stops.push('S'); })],
  ['cadence_claim', 'error', 'not announced', () => claim((f) => { f.cadences[0].stops = []; })],
  ['cadence_suspension', 'warning', 'suspension', () => damage(['S', 21, 'C5:1 G5:1'])],
  ['cadence_place', 'warning', 'unusual', () => claim((f) => { f.cadences[0].degree = '2'; })],
  ['final_close', 'error', 'before the end', () => claim((f) => { f.cadences.pop(); })],
  ['final_close', 'error', 'not on the final', () => claim((f) => { f.cadences.pop(); })],
  ['entries_count', 'warning', 'Few points', () => build({ manner: 'monteverdi' })],
  ['liberty', 'error', 'not marked', () => build({ lines: put(['A', 30, 'F4:1 F#4:1']), manner: 'schuetz' })],
  ['liberty', 'error', 'notes do not show it', () => edit((e) => { e.motet.liberties = [{ note: 'A5', kind: 'diminished_fourth' }]; }, { manner: 'schuetz' })],
  ['liberty', 'error', 'Schütz only', () => edit((e) => { e.motet.liberties = [{ note: 'A5', kind: 'chromatic_step' }]; }, { manner: 'monteverdi' })],
  ['structure', 'error', 'liberties is incomplete', () => edit((e) => { e.motet.liberties = [{ note: 'A5', kind: 'tritone' }]; }, { manner: 'schuetz' })],
  // what the piece does not say
  ['copied_bar', 'error', 'repeats bar 7', () => damage(['S', 28, 'C5:3 B4:1'], ['A', 28, 'C4:2 r:2'], ['B', 28, 'C3:2 E3:1 G3:1'])],
  ['no_imitation', 'error', 'No voice imitates', () => damage(['B', 4, 'A2:3 C3:1'], ['S', 12, 'A4:4'], ['A', 28, 'D4:1 F4:3'], ['B', 32, 'A2:2 D3:2'])],
  ['voices_together', 'error', 'All voices begin', () => damage(['S', 0, 'A4:12'], ['B', 0, 'D3:4'])],
  ['voices_together', 'error', 'All voices enter', () => damage(['S', 27, 'r:1'], ['B', 27, 'r:1'])],
  ['silent_voice', 'error', 'does not come back', () => damage(['A', 42, 'D4:2 r:4'])],
  ['silent_voice', 'error', 'short note', () => damage(['A', 24, 'C4:1 D4:0.5 r:2.5'])],
  ['silent_voice', 'warning', 'without a motif', () => damage(['S', 26, 'r:8'])],
  ['full_stop', 'error', 'All voices stop', () => damage(['S', 26, 'r:2'], ['B', 26, 'r:2'])],
  ['texture', 'warning', 'no voice moves', () => damage(['S', 12, 'A4:16'], ['A', 12, 'E4:16'], ['B', 12, 'A2:16'])],
  ['texture', 'warning', 'move together', () => damage(['S', 12, 'A4:2 C5:2 B4:2 D5:2 D5:2 C5:2 C5:2 B4:2 A4:2 C5:2 C5:2 E5:2'], ['A', 12, 'D4:2 E4:2 D4:2 G4:2 G4:2 E4:2 C4:2 G4:2 D4:2 F4:2 E4:2 G4:2'], ['B', 12, 'F3:2 A3:2 G3:2 B3:2 B3:2 A3:2 C3:2 G3:2 F3:2 D3:2 A2:2 C3:2'])],
  ['sixth_chords', 'warning', 'Long chain', () => damage(['S', 12, 'C5:1 D5:1 E5:1 D5:1 C5:1 B4:1'], ['A', 12, 'G4:1 A4:1 B4:1 A4:1 G4:1 F4:1'], ['B', 12, 'E3:1 F3:1 G3:1 F3:1 E3:1 D3:1'])],
  ['line', 'warning', 'repeated notes', () => damage(['S', 12, Array(28).fill('A4:1').join(' ')], ['A', 8, Array(16).fill('E4:1').join(' ')])],
  ['one_degree', 'warning', 'same note', () => claim((f) => { f.cadences[0].degree = '1'; }, put(['S', 20, 'D5:3 C#5:1 D5:3'], ['A', 20, 'D4:2 E4:2 D4:2'], ['B', 20, 'D3:2 A2:2 D3:2']))],
  ['last_chord', 'error', 'Minor third', () => damage(['A', 46, 'F4:2'])],
  ['last_chord', 'error', 'not stand on the final', () => damage(['B', 46, 'B2:2'])],
  ['last_chord', 'error', 'not a triad', () => damage(['A', 46, 'B4:2'])],
];
for (const [rule, severity, words, make] of CASES) test(`${rule}: ${words}`, () => {
  const r = checkMotet(make());
  assert.ok(r.findings.some((f) => f.rule === rule && f.severity === severity && new RegExp(words).test(f.message)), `not found:\n${show(r)}`);
  for (const f of r.findings) { assert.doesNotMatch(f.message, /could not be evaluated/); assert.ok(Array.isArray(f.start) && Array.isArray(f.end) && num(f.end) >= num(f.start)); }
});

test('a leap into a seventh on a weak beat is found, which the ordinary rules did not see', () => {
  const e = JSON.parse(fs.readFileSync(new URL('./fixtures/example-motet.json', import.meta.url))), n = e.notes.S.find((x) => num(x.start) === 24);
  assert.ok(!checkMotet(e).findings.some((f) => f.rule === 'dissonance'));
  n.pitch = P('D5');
  assert.ok(checkMotet(e).findings.some((f) => f.rule === 'dissonance' && f.severity === 'error' && /soprano.*bar 7/.test(f.message)));
});
test('Schütz may take three liberties, not four; Palestrina none', () => {
  const steps = [['S', 28, 'A4:2 Ab4:1'], ['B', 16, 'G3:1 G#3:1'], ['A', 30, 'F4:1 F#4:1'], ['S', 14, 'C5:1 C#5:1']], made = (n, manner) => checkMotet(build({ lines: put(...steps.slice(0, n)), manner })).findings.filter((f) => f.rule === 'chromatic_step' && /Chromatic step/.test(f.message));
  assert.deepEqual(made(3, 'schuetz').map((f) => f.severity), ['info', 'info', 'info']);
  assert.equal(made(4, 'schuetz').filter((f) => f.severity === 'error').length, 1);
  assert.ok(made(3, 'palestrina').every((f) => f.severity === 'warning'));
});
test('a liberty that is marked is no fault', () => {
  const marked = (change, v, at, kind, manner = 'schuetz') => { const e = build({ lines: put(change), manner }); e.motet.liberties = [{ note: firstNote(e, v, at).id, kind }]; return checkMotet(e).findings.filter((f) => ['liberty', 'melodic_leap', 'chromatic_step', 'dissonance', 'role'].includes(f.rule) && (f.severity === 'info' || f.rule === 'liberty')).map((f) => `${f.severity} ${f.rule}`); };
  assert.deepEqual(marked(['A', 30, 'F4:1 F#4:1'], 'A', 31, 'chromatic_step'), ['info chromatic_step']);
  assert.deepEqual(marked(['A', 11, 'E4:1 E4:1'], 'A', 12, 'restruck_suspension'), ['info dissonance']);
  assert.deepEqual(marked(['S', 38, 'F5:3 C#5:1'], 'S', 41, 'diminished_fourth'), ['info melodic_leap']);
  assert.deepEqual(marked(['A', 11, 'E4:1 E4:1'], 'A', 12, 'chromatic_step'), ['error liberty', 'error liberty', 'info dissonance']);
});
test('two voices may sing the motif together in thirds in the manner of Schütz and of early Monteverdi, not in that of Palestrina', () => {
  const of = (manner) => checkMotet(build({ lines: put(['B', 0, 'B2:2 D3:2 C3:1 D3:1 E3:1 F3:1']), manner, facts: (f) => { f.points[0].entries[1] = ['B', 0]; return f; } })).findings.filter((f) => ['entry_distance', 'entry_pitch'].includes(f.rule)).map((f) => f.rule);
  assert.deepEqual(of('schuetz'), []); assert.deepEqual(of('monteverdi'), []); assert.deepEqual(of('palestrina'), ['entry_pitch', 'entry_distance']);
});
test('consonant fourth, cambiata, anticipation and passing notes are allowed', () => {
  const clean = (...c) => checkMotet(damage(...c)).findings.filter((f) => f.rule === 'dissonance').map((f) => f.message);
  assert.deepEqual(clean(['S', 21, 'C5:1.5 B4:0.5 B4:1']), []); // the resolution comes early and is struck again
  assert.deepEqual(clean(['A', 8, 'G4:1.5 F4:0.5 F4:1']), []);
  assert.deepEqual(clean(['S', 38, 'D5:2.5 C#5:0.5 C#5:1']), []);
  assert.deepEqual(clean(['A', 46, 'D4:1 F#4:1'], ['B', 36, 'A2:4'], ['A', 36, 'E4:1 D4:2 C#4:1'], ['S', 36, 'A4:2 E5:3']), []); // fourth over a held bass, then suspended
});
test('a passage in chords may follow a full stop, once', () => {
  const lines = put(['S', 27, 'r:1 A4:2 A4:2 B4:2 C5:2'], ['A', 26, 'r:2 F4:2 F4:2 D4:2 E4:2'], ['B', 27, 'r:1 D3:2 D3:2 G3:2 C3:2']), facts = (f) => { const p = f.points[0]; p.entries = p.entries.slice(0, 3); p.end = 27; f.points.push({ kind: 'block', start: 28, end: 36, exact: 0, subject: [], entries: [] }); f.cadences[0].stops = ['A']; return f; };
  const planned = checkMotet(build({ lines, facts })).findings.map((f) => f.rule), unplanned = checkMotet(build({ lines })).findings.map((f) => f.rule);
  for (const rule of ['full_stop', 'voices_together']) { assert.ok(!planned.includes(rule), rule); assert.ok(unplanned.includes(rule), rule); }
  assert.ok(!planned.includes('imitation') && !planned.includes('blocks'));
});
test('a dotted note held into a strong beat is a suspension, not a passing note', () => {
  const e = damage(['A', 11, 'E4:1.5 D4:0.5 D4:1']); firstNote(e, 'A', 11).role = 'suspension';
  assert.ok(!checkMotet(e).findings.some((f) => ['role', 'dissonance'].includes(f.rule)), show(checkMotet(e)));
});
test('check() sends motets here and nothing else', () => {
  assert.deepEqual(check(build()).rulesRun, MOTET_RULE_IDS);
  const other = JSON.parse(fs.readFileSync(new URL('./fixtures/example-exercise.json', import.meta.url)));
  assert.deepEqual(check({ ...other, motet: build().motet }).rulesRun, RULE_IDS);
});
test('nonsense is reported, not thrown', () => {
  for (const x of [null, {}, { settings: {} }, { ...build(), notes: {} }, { ...build(), motet: { points: [{}], cadences: [null] } }]) assert.equal(checkMotet(x).ok, false);
});
test('no rule is without a test', () => {
  const tested = new Set([...CASES.map(([r]) => r), 'tune', 'cantus_firmus', 'tune_head']); // these three: check.motet.tune.test.js
  assert.deepEqual(MOTET_RULE_IDS.filter((r) => !tested.has(r)), []);
});
