// Score -> Source: the bass, its bars, printed figures, corrections. All music here is written for these tests.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ImportError, TICKS, describe, noticeText, reduce, typedFigures } from '../../src/import/index.js';
import { readChords } from '../../src/import/harmony.js';
import { lowestLine } from '../../src/import/reduce.js';
import { buildSource } from '../../src/library/build.js';
import { cleanSource } from '../../src/library/source.js';
import { degreePc, pcKey } from '../../src/shared/pitch.js';
import { line, score } from './scores.js';

const printed = (bass, figures, upper = [], more = {}) => { const s = score([{ id: 'V', notes: upper[0] ?? 'r:4' }, ...upper.slice(1).map((notes, i) => ({ id: `W${i}`, notes })), { id: 'B', notes: bass, figures }], more); return { s, ...reduce(s, { ...describe(s).suggested, ...more.options }) }; };
const codes = (r) => r.notices.map((n) => n.code);

test('a printed continuo is taken as it stands, whatever the other parts play', () => {
  const r = printed('C3:1 D3:1 E3:1 F3:1|G3:2 C3:2', { '0:1': '6', '0:2': '6', '0:3': '6/5', '1:0': '4', '1:1': '3' }, ['C5:1 A4:1 G4:1 A4:1|B4:2 C5:2', 'E4:1 F4:1 C4:1 C4:1|D4:2 E4:2']);
  assert.equal(r.source.notes, 'C3:16 D3:16 E3:16 F3:16|G3:32 C3:32');
  assert.equal(r.source.figures, '16=6 32=6 48=6/5|0=4 16=3');
  assert.equal(r.source.given, 'printed');
  assert.deepEqual(r.source.key, { tonic: 'C', mode: 'major' });
  assert.deepEqual(r.chords.map((c) => [c.at, c.bar, c.text, c.printed]), [['0:0', 1, '', false], ['0:16', 1, '6', true], ['0:32', 1, '6', true], ['0:48', 1, '6/5', true], ['1:0', 2, '4', true], ['1:16', 2, '3', true], ['1:32', 2, '', false]]);
  assert.doesNotThrow(() => cleanSource(r.source));
  assert.equal(buildSource(r.source).exercise.piece.figured, true);
});
test('the accidentals of old prints: a sharp over a flattened step is a natural, a flat over a sharpened one likewise', () => {
  assert.equal(printed('C3:4', { '0:0': '#6' }, [], { fifths: -3 }).source.figures, '0=n6');
  assert.equal(printed('D3:4', { '0:0': 'b' }, [], { fifths: 2 }).source.figures, '0=n');
  assert.equal(printed('D3:4', { '0:0': '#' }, [], { fifths: -1 }).source.figures, '0=#');
  assert.equal(printed('C3:4', { '0:0': 'b6' }, ['C5:4', 'Ab4:4'], { fifths: 0 }).source.figures, '0=b6');
});
test('an accidental beside 7 belongs to the third where the parts say so, and only there', () => {
  assert.equal(printed('D3:4', { '0:0': '#7' }, ['C5:4', 'F#4:4']).source.figures, '0=7/#');
  assert.equal(printed('D3:4', { '0:0': '#7' }, ['C#5:4', 'F4:4']).source.figures, '0=#7');
  assert.equal(printed('D3:4', { '0:0': '#7' }, ['A4:4', 'D4:4']).source.figures, '0=#7');
});
test('the stroke through a 5: diminished, unless the raised fifth sounds', () => {
  const s = (upper) => { const x = score([{ id: 'V', notes: upper }, { id: 'B', notes: 'C3:4', figures: { '0:0': '5' } }]); x.parts[1].figures[0].figures = [{ number: 5, accidental: -1, stroke: 'slash' }]; return reduce(x, describe(x).suggested).source.figures; };
  assert.equal(s('Gb4:4'), '0=b5');
  assert.equal(s('G4:4'), '0=n5');
});
test('a line of extension: the chord goes on, written out only where the library would strike another one', () => {
  assert.equal(printed('C3:1 D3:1 E3:2', { '0:0': '8', '0:1': '--', '0:2': '6' }).source.figures, '0=8 16=7/4/2 32=6');
  assert.equal(printed('C3:1 C3:1 E3:2', { '0:0': '6', '0:1': '--', '0:2': '6' }).source.figures, '0=6 32=6');
});
test('a short unfigured note on the beat has its own triad where the parts change with it', () => {
  const change = printed('G3:0.5 A3:0.5 Bb3:0.5 G3:0.5 F3:2', { '0:0': '6' }, ['Eb5:1 D5:1 C5:2', 'G4:1 F4:1 F4:2', 'Bb3:1 D4:1 A3:2'], { fifths: -2 }), stay = printed('G3:0.5 A3:0.5 Bb3:0.5 G3:0.5 F3:2', { '0:0': '6' }, ['Eb5:2 C5:2', 'G4:2 F4:2', 'Bb3:2 A3:2'], { fifths: -2 });
  assert.equal(change.source.figures, '0=6 16=');
  assert.equal(stay.source.figures, '0=6');
  assert.ok(change.chords.every((c) => c.text || !c.printed));
});
test('upbeats are filled with rests before, a short last bar after; the number of the first bar is kept', () => {
  const r = printed('G2:1|C3:2 G3:2|C3:3', { '1:2': '7' }, [], { lengths: [1, 4, 3], numbers: ['0', '1', '2'], upbeat: true });
  assert.equal(r.source.notes, 'r:48 G2:16|C3:32 G3:32|C3:48 r:16');
  assert.equal(r.source.figures, '|32=7|');
  assert.equal(r.source.firstBar, 0);
  const from = reduce(r.s, { bass: 'B', from: 1, to: 2, figures: 'printed' });
  assert.deepEqual([from.source.notes, from.source.firstBar], ['C3:32 G3:32|C3:48 r:16', 1]);
});
test('sections end where the metre or the signature changes; what cannot be practised says why', () => {
  const s = score([{ id: 'P', notes: 'C5:4|D5:4|E5:3|F5:7|G5:4' }, { id: 'Q', notes: 'C3:4|D3:4|E3:3|F3:7|G3:4' }], { metres: ['4/4', '4/4', '3/4', '7/4', '4/4'], lengths: [4, 4, 3, 7, 4] });
  s.bars[1].fifths = 1;
  const d = describe(s);
  assert.deepEqual(d.sections.map((x) => [x.from, x.to, x.metre, x.usable]), [[0, 0, '4/4', true], [1, 1, '4/4', true], [2, 2, '3/4', true], [3, 3, '7/4', false], [4, 4, '4/4', true]]);
  assert.match(noticeText(d.sections[3].why), /7\/4/);
  assert.throws(() => reduce(s, { bass: 'Q', from: 0, to: 2, figures: 'parts' }), (e) => e instanceof ImportError && e.code === 'metre');
});
test('a bar that is longer than its metre makes several bars, or is an error that names it', () => {
  const s = score([{ id: 'B', notes: 'C3:4 D3:4' }], { lengths: [8] });
  assert.equal(reduce(s, describe(s).suggested).source.notes, 'C3:64|D3:64');
  const bad = score([{ id: 'B', notes: 'C3:4|C3:5' }], { lengths: [4, 5] });
  assert.deepEqual(describe(bad).sections.map((x) => x.usable), [true, false]);
  assert.throws(() => reduce(bad, { bass: 'B', from: 0, to: 1, figures: 'octave' }), (e) => e.code === 'rhythm' && /bar 2/.test(e.message));
});
test('which bass is offered first: the figured one, the lowest part, or the lowest note where the parts take turns', () => {
  const figured = score([{ id: 'S', name: 'Violin', notes: 'C5:4' }, { id: 'B', name: 'Organ', notes: 'E3:4', figures: { '0:0': '6' } }, { id: 'X', name: 'Violone', notes: 'E2:4' }]), d = describe(figured);
  assert.deepEqual(d.basses.map((b) => b.id), ['B', 'lowest', 'X', 'S']);
  assert.deepEqual([d.basses[0].figured, d.basses[0].likely, d.suggested.figures], [true, true, 'printed']);
  const turns = score([{ id: 'S', notes: 'C5:4|C4:4|D4:4|C4:4' }, { id: 'A', notes: 'C4:4|E4:4|F4:4|E4:4' }]);
  assert.equal(describe(turns).suggested.bass, 'lowest');
  assert.equal(reduce(turns, describe(turns).suggested).source.notes, 'C4:64|C4:64|D4:64|C4:64');
  assert.equal(describe(score([{ id: 'B', notes: 'C3:4' }])).suggested.figures, 'octave');
});
test('the lowest line: inner voices, chords after the beat, a note that stays behind', () => {
  const low = (text) => lowestLine(line(text).sort((a, b) => a.start - b.start), '3/4').map((n) => `${n.pitch.step}${n.pitch.octave}@${n.start / TICKS}+${n.dur / TICKS}`).join(' ');
  const at = (text, start) => line(text).map((n) => ({ ...n, start: n.start + start * TICKS }));
  const join = (...lists) => lowestLine(lists.flat(), '3/4').map((n) => `${n.pitch.step}${n.pitch.octave}@${n.start / TICKS}+${n.dur / TICKS}`).join(' ');
  assert.equal(low('C3:1 D3:1 E3:1'), 'C3@0+1 D3@1+1 E3@2+1');
  assert.equal(join(at('C3:3', 0), at('E3:1 F3:1 G3:1', 0)), 'C3@0+3');
  assert.equal(join(at('C3:1', 0), at('G3:1', 1), at('C4:1', 1), at('G3:1', 2), at('C4:1', 2)), 'C3@0+3'); // waltz
  assert.equal(join(at('C3:1', 0), at('E3:3', 0)), 'C3@0+1 E3@1+2');
});
test('the left hand of a keyboard: the lowest note of a broken chord is the bass; a printed continuo keeps every note', () => {
  const s = score([{ id: 'P', staves: ['E5:4|D5:2 C5:2', 'C3:0.5 G3:0.5 E3:0.5 G3:0.5 C3:0.5 G3:0.5 E3:0.5 G3:0.5|B2:0.5 G3:0.5 D3:0.5 G3:0.5 C3:2'] }]), r = reduce(s, describe(s).suggested);
  assert.equal(r.source.notes, 'C3:64|B2:32 C3:32');
  assert.equal(r.source.figures, '|0=6');
  assert.deepEqual(codes(r), ['bass-goes-on']);
  s.parts[0].figures = [{ start: 0, dur: null, figures: [{ number: 5, accidental: null }] }];
  assert.match(reduce(s, describe(s).suggested).source.notes, /^C3:8 G3:8 E3:8/);
});
test('triplets and very short notes in the bass give way to what the printed page can hold, and the page is told', () => {
  const third = 1 / 3, r = printed(`C3:${third} E3:${third} G3:${third} D3:1 r:${third} E3:${2 * third} F3:0.03125 G3:0.96875|C3:4`, {}, ['C5:4|C5:4'], { options: { figures: 'parts', bass: 'B' } });
  assert.equal(r.source.notes, 'C3:16 D3:16 r:8 E3:8 F3:16|C3:64');
  assert.deepEqual(r.notices.map((n) => [n.code, n.bar, n.n]), [['bass-simplified', '1', 1]]);
});
test('ties across the bar are kept, rests stay rests', () => {
  assert.equal(printed('C3:2 D3:2~|D3:1 r:1 C3:2', {}).source.notes, 'C3:32 D3:32~|D3:16 r:16 C3:32');
});
test('corrections: one figure replaces another, the empty one is a plain triad, nonsense is refused with a notice', () => {
  const bass = 'C3:1 D3:1 E3:1 F3:1|G3:4', figures = { '0:1': '6', '0:2': '6' }, edit = (edits) => printed(bass, figures, ['C5:4|B4:4'], { options: { edits } });
  const r = edit({ '0:16': '6 4 3', '0:32': '', '1:0': '♯' });
  assert.equal(r.source.figures, '16=6/4/3 32=|0=#');
  assert.deepEqual(r.chords.find((c) => c.at === '0:16'), { at: '0:16', bar: 1, text: '6/4/3', printed: false });
  const bad = edit({ '0:16': 'hello', '1:0': '11', '7:0': '6', 'x': '6', '0:900': '6' });
  assert.equal(bad.source.figures, '16=6 32=6|');
  assert.deepEqual(codes(bad), ['figure-refused', 'figure-refused', 'figure-nowhere', 'figure-nowhere', 'figure-nowhere']);
  assert.match(noticeText(bad.notices[0]), /not a figure that can be read, bar 1\. /);
});
test('what may be typed for a figure', () => {
  for (const [typed, text] of [['6', '6'], ['65', '6/5'], ['5/6', '6/5'], ['6 5', '6/5'], ['4/3', '4/3'], ['6#', '#6'], ['#6', '#6'], ['4+/2', '#4/2'], ['♭7', 'b7'], ['7 ♮', '7/n'], ['', ''], [' ', ''], ['3#', '#3'], ['6\n4', '6/4'], ['642', '6/4/2'], ['##', '##']]) assert.deepEqual(typedFigures(typed), [text], typed);
  for (const [typed, list] of [['7 6', ['7', '6']], ['98', ['9', '8']], ['4 #', ['4', '#']], ['7 #6', ['7', '#6']], ['56', ['5', '6']], ['5/4 - 3', ['5/4', '3']], ['6/4 – 5/3', ['6/4', '5/3']]]) assert.deepEqual(typedFigures(typed), list, typed);
  for (const bad of ['a', '1', '0', '66', '6/6', '#/3', '10', '6/5/4/3/2/7', '<b>', null, 6, '6'.repeat(50), '-', '7 -', '-6', '7 - q']) assert.equal(typedFigures(bad), null, String(bad));
});
test('the original upper parts go along if they are at most three simple lines; doublings are left out', () => {
  const bass = 'C3:2 G3:2', four = score([{ id: 'S', notes: 'E5:2 D5:2' }, { id: 'V', notes: 'E5:2 D5:2' }, { id: 'T', notes: 'G4:2 G4:2' }, { id: 'A', notes: 'C5:2 B4:2' }, { id: 'B', notes: bass }, { id: 'X', notes: 'C2:2 G2:2' }]), o = { bass: 'B', from: 0, to: 0, figures: 'parts' };
  assert.deepEqual(reduce(four, o).source.upper, [{ voice: 'S', notes: 'E5:32 D5:32' }, { voice: 'A', notes: 'C5:32 B4:32' }, { voice: 'T', notes: 'G4:32 G4:32' }]);
  const many = score([...['E5:4', 'D5:4', 'C5:4', 'B4:4'].map((notes, i) => ({ id: `P${i}`, notes })), { id: 'B', notes: bass }]);
  assert.equal(reduce(many, o).source.upper, undefined);
  assert.equal(reduce(score([{ id: 'S', notes: `C5:${1 / 3} D5:${1 / 3} E5:${1 / 3} F5:3` }, { id: 'B', notes: bass }]), o).source.upper, undefined);
});
test('what is missing is said: no printed figures, nothing over the bass, too many bars', () => {
  const s = score([{ id: 'S', notes: 'E5:4' }, { id: 'B', notes: 'C3:4' }]), alone = score([{ id: 'B', notes: 'C3:4' }]), long = score([{ id: 'B', notes: Array(120).fill('C3:4').join('|') }]);
  const a = reduce(s, { bass: 'B', from: 0, to: 0, figures: 'printed' }), b = reduce(alone, { bass: 'B', from: 0, to: 0, figures: 'parts' }), c = reduce(long, { bass: 'B', from: 0, to: 119, figures: 'octave' });
  assert.deepEqual([a.source.given, codes(a)], ['parts', ['no-printed-figures']]);
  assert.deepEqual([b.source.given, codes(b)], ['octave', ['only-a-bass']]);
  assert.deepEqual([c.source.notes.split('|').length, codes(c)], [96, ['too-long']]);
  assert.equal(describe(long).suggested.to, 31);
  assert.throws(() => reduce(score([{ id: 'S', notes: 'C5:4' }, { id: 'B', notes: 'r:4' }]), { bass: 'B', from: 0, to: 0, figures: 'parts' }), (e) => e.code === 'no-bass');
});
test('the home key: last bass, signature, leading note; an excerpt is judged by its own notes; the reader decides', () => {
  const key = (bass, upper, more = {}) => { const s = score([{ id: 'S', notes: upper }, { id: 'B', notes: bass }], more), k = reduce(s, { ...describe(s).suggested, ...more.options }).source.key; return `${k.tonic} ${k.mode}`; };
  assert.equal(key('A2:2 D3:2|E3:2 A2:2', 'C5:2 B4:2|G#4:2 A4:2', { mode: 'major' }), 'A minor');
  assert.equal(key('C3:2 F3:2|G3:2 C3:2', 'E5:2 C5:2|B4:2 C5:2', { mode: 'minor' }), 'C major');
  assert.equal(key('G3:2 C3:2|D3:2 G2:2', 'Bb4:2 Eb5:2|F#4:2 G4:2', { fifths: -1 }), 'G minor'); // one flat less than today
  assert.equal(key('D3:2 Bb2:2|G2:2 A2:2', 'F4:2 D4:2|Bb4:2 C#5:2', { fifths: -1 }), 'D minor'); // ends on the dominant
  assert.equal(key('G3:2 C3:2|D3:2 G3:2|C3:4', 'B4:2 C5:2|F#4:2 G4:2|C5:4', { options: { from: 0, to: 1 } }), 'G major');
  assert.equal(key('C3:4', 'E5:4', { options: { key: { tonic: 'F', mode: 'major' } } }), 'F major');
});
test('reduce reads figures as the library does', () => {
  const r = printed('C3:0.5 D3:0.5 E3:0.5 F3:0.5 G3:1 G2:1|G2:1 r:1 B2:1 C3:1|F3:2 F#3:1 G3:1|A3:0.5 G3:0.5 F3:0.5 E3:0.5 B2:1 r:1|C3:4', { '0:2': '4', '0:3': '3', '1:2': '5', '2:1': '6/5', '2:2': '7', '3:2': '#', '3:3': '6' }, ['C5:4|D5:4|C5:4|C5:4|C5:4']);
  const { exercise } = buildSource(r.source), notes = [];
  let at = 0;
  for (const bar of r.source.notes.split('|')) for (const w of bar.split(' ')) { const [, name, dur] = /^(r|[A-G][#b]*\d):(\d+)/.exec(w), m = /^([A-G])([#b]*)(\d)$/.exec(name); if (m) notes.push({ start: at * 60, dur: dur * 60, pitch: { step: m[1], alter: m[2].startsWith('#') ? 1 : m[2] ? -1 : 0, octave: Number(m[3]) } }); at += Number(dur); }
  const figures = new Map(r.source.figures.split('|').flatMap((bar, i) => bar.split(' ').filter(Boolean).map((f) => { const [t, text] = f.split('='); return [(i * 64 + Number(t)) * 60, text]; })));
  const set = (list) => [...new Set(list.map(pcKey))].sort().join(' ');
  assert.deepEqual(readChords(notes, figures, '4/4', 0).map((h) => [h.start / TICKS, set([h.bass, ...h.tones.map((t) => t.pc)])]), exercise.harmonies.map((h) => [h.start[0] / h.start[1], set([h.bass, ...h.tones].map((d) => degreePc(h.key, d)))]));
});
test('a bass that enters late is where the suggested excerpt begins', () => {
  const s = score([{ id: 'B', notes: `${'r:4|'.repeat(50)}C3:2 G3:2|G2:2 C3:2` }]), { suggested } = describe(s);
  assert.deepEqual([suggested.from, suggested.to], [50, 51]);
  assert.equal(reduce(s, suggested).source.notes, 'C3:32 G3:32|G2:32 C3:32');
});
const hand = (bass, upper, more) => { const s = score([{ id: 'P', staves: [upper, bass] }], more); return reduce(s, { ...describe(s).suggested, figures: 'parts' }).source; };
test('an upbeat does not shift the bar lines under a left hand: Alberti bass and waltz', () => {
  const alberti = 'C3:0.5 G3:0.5 E3:0.5 G3:0.5 C3:0.5 G3:0.5 E3:0.5 G3:0.5|B2:0.5 G3:0.5 D3:0.5 G3:0.5 C3:2', over = 'E5:4|D5:2 C5:2', plain = hand(alberti, over), after = hand(`r:1|${alberti}`, `G4:1|${over}`, { lengths: [1, 4, 4], upbeat: true });
  assert.equal(plain.notes, 'C3:64|B2:32 C3:32'); assert.equal(after.notes.split('|').slice(1).join('|'), plain.notes);
  // a waltz: chords after the beat, as a second voice on the same staff
  const waltz = (start) => { const s = score([{ id: 'P', staves: [`${start ? 'G4:1|' : ''}E5:3|F5:3`, `${start ? 'r:1|' : ''}C3:1 G3:1 G3:1|D3:1 A3:1 A3:1`] }], { metre: '3/4', ...(start && { lengths: [1, 3, 3], upbeat: true }) }); for (const n of s.parts[0].notes.filter((n) => n.staff === 2 && n.pitch.octave === 3 && 'GA'.includes(n.pitch.step))) s.parts[0].notes.push({ ...n, pitch: { ...n.pitch, step: n.pitch.step === 'G' ? 'C' : 'D', octave: 4 } }); s.parts[0].notes.sort((a, b) => a.start - b.start); return reduce(s, describe(s).suggested).source.notes; };
  assert.equal(waltz(false), 'C3:48|D3:48'); assert.equal(waltz(true), 'r:32 r:16|C3:48|D3:48'.replace('r:32 r:16', 'r:48'));
  assert.equal(hand('C3:0.5 G3:0.5 E3:0.5 G3:0.5', 'E5:2', { metre: '4/8', lengths: [2] }).metre, '2/4');
});
test('a printed figure over a short rest belongs to the bass note just left, to the next one only where the parts say so', () => {
  const over = (upper, figures, bass = 'C3:1 r:1 D3:1 G2:1') => printed(bass, figures, upper);
  const held = over(['B4:1 A4:1 A4:1 B4:1', 'E4:2 F4:1 D4:1'], { '0:0': '7', '0:1': '6', '0:2': '6' });
  assert.equal(held.source.figures, '0=7 16=6 32=6'); assert.deepEqual(codes(held), []);
  const sounds = buildSource(held.source).exercise; assert.ok(sounds.notes.S.concat(sounds.notes.A, sounds.notes.T).some((n) => n.pitch?.step === 'A' && n.start[0] / n.start[1] === 1), 'the sixth is struck over the rest');
  assert.equal(over(['C5:1 B4:2 B4:1', 'E4:1 D4:2 D4:1', 'G4:1 F4:2 D4:1'], { '0:1': '6' }).source.figures, '32=6'); // B-D-F is the sixth chord of the D that follows
  assert.equal(over(['C5:4'], { '0:1': '6' }, 'r:2 D3:1 G2:1').source.figures, '32=6'); // nothing sounded before
  const long = printed('C3:4|r:4|D3:2 G2:2', { '1:0': '6', '2:0': '7' }, ['C5:4|C5:4|C5:4']);
  assert.deepEqual([long.source.figures, long.notices], ['||0=7', [{ code: 'figures-unplaced', n: 1, bar: '2' }]]);
});
test('a lone sharp is a major triad with its perfect fifth, whatever the signature says; a printed 5 stays', () => {
  const chord = (figure) => { const { exercise: x } = buildSource(printed('F#3:2 B2:2', { '0:0': figure }, [], { fifths: 1 }).source), [h] = x.harmonies; return h.tones.map((d) => pcKey(degreePc(h.key, d))).join(); }, key = (...list) => list.map(([step, alter]) => pcKey({ step, alter })).join();
  assert.equal(chord('#'), key(['A', 1], ['C', 1])); assert.equal(chord('7/#'), key(['A', 1], ['C', 1], ['E', 0])); assert.equal(chord('5/#'), key(['A', 1], ['C', 0]));
  const s = score([{ id: 'S', notes: 'A#4:2 B4:2' }, { id: 'A', notes: 'C#5:2 D5:2' }, { id: 'B', notes: 'F#3:2 B2:2' }], { fifths: 1 });
  assert.equal(reduce(s, { bass: 'B', from: 0, to: 0, figures: 'parts' }).source.figures, '0=#');
});
test('a line of extension ends where the parts go on, and nothing is invented where no figure says the held chord', () => {
  // the line after a sharp, and both parts have moved on to the new bass note
  assert.equal(printed('D3:2 G3:1 C3:1', { '0:0': '#', '0:2': '--' }, ['F#4:2 G4:1 E4:1', 'A4:2 G4:1 G4:1']).source.figures, '0=#');
  assert.equal(printed('C3:2 F3:1 C3:1', { '0:0': '6', '0:2': '--' }, ['A4:4', 'E4:4']).source.figures, '0=6 32=7');
});
test('the parts and the printed figures do not agree: the figures stay, and it is said', () => {
  const r = printed('C3:1 D3:1 G2:2', { '0:1': '6' }, ['E4:1 F#4:1 G4:2', 'G4:1 B4:1 B4:2']);
  assert.equal(r.source.figures, '16=6'); assert.deepEqual(r.notices, [{ code: 'figures-against-parts', n: 1, bar: '1' }]);
});
test('a piano score of two sections has its harmony in both hands', () => {
  const left = 'C3:1 G3:1 C3:1 G3:1', s = score([{ id: 'P', staves: ['E5:4|D5:4|E5:4|D5:4', Array(4).fill(left).join('|')] }]);
  s.bars[2].fifths = s.bars[3].fifths = 1; for (const n of s.parts[0].notes.filter((n) => n.pitch.step === 'G')) s.parts[0].notes.push({ ...n, pitch: { step: 'E', alter: 0, octave: 4 } }); s.parts[0].notes.sort((a, b) => a.start - b.start);
  const { suggested } = describe(s); assert.equal(suggested.figures, 'parts'); assert.equal(reduce(s, suggested).parts, true);
  assert.equal(reduce(score([{ id: 'B', notes: 'C3:4' }]), { bass: 'B', from: 0, to: 0, figures: 'octave' }).parts, false);
});
test('two figures typed for one note divide it; later corrections count inside', () => {
  const edit = (bass, edits, more = {}) => printed(bass, {}, ['C5:4'], { ...more, options: { edits, figures: 'octave' } });
  assert.equal(edit('D3:2 G3:2', { '0:0': '7 6', '0:32': '4 #' }).source.figures, '0=7 16=6 32=4 48=#');
  assert.deepEqual(edit('D3:2 G3:2', { '0:0': '7 6' }).chords.map((c) => [c.at, c.text]).slice(0, 2), [['0:0', '7'], ['0:16', '6']]);
  assert.equal(edit('D3:1.5 C3:0.5 G3:2', { '0:0': '76' }).source.figures, '0=7 16=6'); // a dotted note: on the beat, then the rest of it
  assert.equal(edit('D3:0.5 C3:1.5 G3:2', { '0:0': '7 6' }).source.figures, '0=7 4=6'); assert.equal(edit('D3:2 G3:2', { '0:16': '#6', '0:0': '7 6' }).source.figures, '0=7 16=#6');
});
test('parts of one name are numbered', () => { assert.deepEqual(describe(score([{ id: '1', name: 'Voice', notes: 'C5:4' }, { id: '2', name: 'Voice', notes: 'C4:4' }, { id: '3', name: 'Organ', notes: 'C3:4' }])).basses.map((b) => b.label), ['Organ', 'The lowest sounding note', 'Voice 2', 'Voice 1']); });
test('the tempo of an excerpt is the last one marked before it, unless the metre has changed since', () => {
  const s = score([{ id: 'B', notes: 'C3:4|D3:4|E3:4|F3:3|G3:3' }], { metres: ['4/4', '4/4', '4/4', '3/4', '3/4'], lengths: [4, 4, 4, 3, 3] }), of = (from, to) => reduce(s, { bass: 'B', from, to, figures: 'octave' }).source.tempo;
  s.tempos = [{ start: 0, tempo: 40 }, { start: 4 * TICKS, tempo: 90 }];
  assert.deepEqual([of(0, 2), of(1, 2), of(2, 2), of(3, 4)], [40, 90, 90, undefined]);
  s.tempos.push({ start: 12 * TICKS, tempo: 120 }); assert.equal(of(4, 4), 120);
  s.tempos = [{ start: TICKS, tempo: 70 }]; assert.equal(of(0, 2), 70, 'a mark that comes a little late');
});
test('a part with very many notes is read in linear time', () => {
  const s = score([{ id: 'S', notes: 'C5:4' }, { id: 'B', notes: 'C3:4' }]), n = 130000;
  s.bars = Array.from({ length: n / 16 }, (_, i) => ({ ...s.bars[0], number: String(i + 1), start: i * 4 * TICKS })); s.length = s.bars.length * 4 * TICKS;
  for (const p of s.parts) p.notes = Array.from({ length: n }, (_, i) => ({ ...p.notes[0], start: (i * TICKS) / 4, dur: TICKS / 4 }));
  const began = Date.now(); assert.equal(reduce(s, describe(s).suggested).source.notes.split('|').length, 32); assert.ok(Date.now() - began < 15000, `${Date.now() - began} ms`); // measured: below one second
});
test('a score is never changed by reading it', () => {
  const s = score([{ id: 'S', notes: 'E5:2 D5:2~|D5:4' }, { id: 'B', notes: 'C3:2 G3:2|G2:4', figures: { '0:2': '#7' } }]), before = JSON.stringify(s);
  describe(s); reduce(s, describe(s).suggested); reduce(s, { ...describe(s).suggested, figures: 'parts' });
  assert.equal(JSON.stringify(s), before);
});
