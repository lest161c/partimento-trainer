// An imported score as an exercise: any Source opens, its bass and figures stay as they are, the original parts are shown untouched. All music here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ORIGINAL_PARTS, buildPiece, buildSource, buildSourceWithVoicings, chordOf, drillSettings, figuresOf } from '../../src/library/build.js';
import { analysed } from '../../src/library/index.js';
import { cleanSource } from '../../src/library/source.js';
import { MANNERS, figurate, mannerChoice } from '../../src/figuration/index.js';
import { METRES, TONICS, usableMetre } from '../../src/shared/constants.js';
import { add, cmp, mod, toNumber } from '../../src/shared/fraction.js';
import { degreePc, midi, pitchName, samePc } from '../../src/shared/pitch.js';
import { rng } from '../../src/shared/random.js';
import { parseTonic } from '../../src/shared/settings.js';
import { fits } from '../../src/realise/rhythm.js';
import { parseMusicXml, toMusicXml } from '../../src/xml/index.js';
import { indexExercise } from '../../src/ui/position.js';
import { attacks, buildTimeline } from '../../src/ui/timeline.js';
import { toMidi } from '../../src/ui/midi.js';
import { readableTonics, transposeExercise } from '../../src/ui/transpose.js';
import { translator } from '../../src/ui/lang/translate.js';
import { de } from '../../src/ui/lang/de.js';

const source = (more) => ({ version: 1, title: 'Trial', composer: 'Nobody', metre: '4/4', fifths: 0, key: { tonic: 'C', mode: 'major' }, notes: 'C3:16 D3:16 E3:16 F3:16|G3:32 G2:32|C3:64', figures: '16=6 32=6 48=6/5|0=5/4 16=3 32=7|', given: 'printed', firstBar: 1, ...more });
const sixteenths = (metre) => toNumber(METRES[metre].bar) * 16, text = (figures) => figures.map((f) => ({ 2: '##', 1: '#', 0: 'n', '-1': 'b', '-2': 'bb', null: '' })[f.accidental] + (f.number ?? '')).join('/');
const line = (list) => list.map((n) => (n.pitch ? pitchName(n.pitch) : 'r') + ':' + toNumber(n.dur) * 16 + (n.tieStart ? '~' : '')).join(' ');
/** Every voice fills the piece without gaps, no note crosses a bar line, and score, playback and keyboard take it. */
function whole(ex) {
  const bar = METRES[ex.metre].bar;
  for (const { id } of ex.voices) {
    let t = [0, 1];
    for (const n of ex.notes[id]) { assert.deepEqual(n.start, t, `${id} ${t}`); assert.ok(cmp(add(mod(t, bar), n.dur), bar) <= 0, `${id} ${t} crosses a bar line`); t = add(t, n.dur); }
    assert.deepEqual(t, ex.length, id);
  }
  for (const o of [{}, { realisation: 'guide', figures: 'sparse' }, { realisation: 'none', keySignatures: 'local', degreeStyle: 'roman' }]) { const xml = toMusicXml(ex, o); assert.doesNotMatch(xml, /undefined|NaN/); assert.equal(parseMusicXml(xml).bars, ex.bars); }
  toMusicXml(ex, { degreeStyle: 'circled', sharedStems: true }); toMidi(ex); buildTimeline(ex, { metronome: true, countIn: true });
  const index = indexExercise(ex); for (let q = 0; q < index.length; q++) assert.ok(index.at(q).block);
}

test('a source becomes an exercise: bass, figures, home key, title', () => {
  const { exercise: x, report } = buildSource(source()); whole(x);
  assert.equal(line(x.notes.B), 'C3:16 D3:16 E3:16 F3:16 G3:32 G2:32 C3:64');
  assert.deepEqual(x.harmonies.map((h) => text(h.figures)), ['', '6', '6', '6/5', '5/4', '3', '7', '']);
  assert.equal(x.title, 'Nobody: Trial'); assert.deepEqual(x.piece, { kind: 'import', figured: true, given: 'printed', composer: 'Nobody', firstBar: 1 }); assert.equal(x.id, 'nobody-trial');
  assert.equal(report.warnings, 0); assert.ok(x.blocks.some((b) => b.id === 'cad_compound'));
  assert.equal(buildSource(source({ composer: '' })).exercise.title, 'Trial'); assert.equal(buildSource(source({ composer: '', title: '' })).exercise.title, 'Untitled');
  assert.deepEqual(buildSource(source({ tempo: 90 })).exercise.tempo, { beat: [1, 1], bpm: 90 });
  // an excerpt that ends on the dominant stays in the key that the source names
  assert.deepEqual(buildSource(source({ notes: 'C3:32 G3:32', figures: '' })).exercise.key, { tonic: { step: 'C', alter: 0 }, mode: 'major' });
});
test('a piece of the library built through a source has the same chords and voices', () => {
  const p = buildPiece('1-1').exercise, metre = p.metre, bar = METRES[metre].bar;
  const bars = Array.from({ length: p.bars }, (_, b) => p.notes.B.filter((n) => Math.floor(toNumber(n.start) / toNumber(bar)) === b)), at = (h) => toNumber(mod(h.start, bar)) * 16;
  const x = buildSource(source({ metre, fifths: p.fifths, key: p.settings.key, notes: bars.map(line).join('|'), figures: bars.map((_, b) => p.harmonies.filter((h) => h.figures.length && Math.floor(toNumber(h.start) / toNumber(bar)) === b).map((h) => `${at(h)}=${text(h.figures)}`).join(' ')).join('|') })).exercise;
  assert.deepEqual(x.notes, p.notes); assert.deepEqual(x.harmonies, p.harmonies); assert.deepEqual(x.blocks, p.blocks);
});
test('only a bass: the rule of the octave, and a figure set by the reader stands against it', () => {
  const scale = 'C3:16 D3:16 E3:16 F3:16|G3:16 A3:16 B3:16 C4:16', plain = buildSource(source({ notes: scale, figures: '', given: 'octave' })).exercise;
  assert.deepEqual(plain.harmonies.map((h) => text(h.figures)), ['', '4/3', '6', '6/5', '', '6', '6/5', '']); assert.equal(plain.piece.figured, false);
  const edited = buildSource(source({ notes: scale, figures: '16=6 32=|', given: 'octave' })).exercise;
  assert.deepEqual(edited.harmonies.map((h) => text(h.figures)).slice(0, 4), ['', '6', '', '6/5']);
  assert.deepEqual(edited.harmonies[2].tones, ['5', '7'], 'nothing after the sign = is a plain triad');
  // without figures a printed continuo still means what its player would play: triads, and a sixth on the leading note
  assert.deepEqual(buildSource(source({ notes: 'C3:32 B2:32|D3:32 C3:32', figures: '|' })).exercise.harmonies.map((h) => h.tones.join()), ['3,5', '2,5', '4,6', '3,5']);
});
test('every printed figure is a tone of its chord', () => {
  const C = { step: 'C', alter: 0 }, tones = (t) => chordOf(C, t, 0).tones.map((x) => pitchName({ ...x.pc, octave: '' })).join(' ');
  for (const [figure, want] of [['9/6', 'E A D'], ['7/6', 'E A B'], ['6/5/4', 'F G A'], ['7/6/4', 'F A B'], ['9/7/5', 'E G B D'], ['9/7/4', 'F G B D'], ['##', 'E## G'], ['bb7', 'E G Bbb'], ['7/#4/2', 'D F# B'], ['6/5', 'E G A'], ['11', 'F G']]) assert.equal(tones(figure), want, figure);
  assert.deepEqual(figuresOf('##/bb7'), [{ number: null, accidental: 2 }, { number: 7, accidental: -2 }]);
});
test('the original parts are shown as given; missing voices are left out', () => {
  const upper = [{ voice: 'A', notes: 'E4:16~ E4:8 D4:8 C4:32|D4:5 E4:59|r:64' }, { voice: 'S', notes: 'r:16 B4:6 C5:2 C5:8 D5:3 C5:5 B4:24|C5:32 B4:32|C5:64' }];
  const r = buildSourceWithVoicings(source({ upper })), first = r.voicings[0], x = first.exercise; whole(x);
  assert.equal(first.label, ORIGINAL_PARTS); assert.equal(first.report.warnings, 0); assert.equal(x.piece.original, true); assert.ok(!r.exercise.piece.original);
  assert.deepEqual(x.voices.map((v) => v.id), ['S', 'A', 'B']); assert.equal(x.settings.texture.voices, 3); assert.deepEqual(Object.keys(x.notes), ['S', 'A', 'B']);
  assert.equal(line(x.notes.S), 'r:16 B4:6 C5:2 C5:8 D5:3 C5:4~ C5:1 B4:24 C5:32 B4:32 C5:64'); // five sixty-fourths have no sign of their own
  assert.equal(line(x.notes.A), 'E4:16~ E4:8 D4:8 C4:32 D4:4~ D4:1 E4:8~ E4:2~ E4:1~ E4:16~ E4:32 r:64');
  assert.deepEqual(x.harmonies, r.exercise.harmonies); assert.deepEqual(x.notes.B, r.exercise.notes.B);
  assert.equal(figurate(x, mannerChoice('naples')), x); // no figure is painted over them
  const low = buildSourceWithVoicings(source({ upper: [{ voice: 'T', notes: 'C4:64|B3:64|C4:64' }] })).voicings[0].exercise; whole(low); assert.deepEqual(low.voices, [{ id: 'S', staff: 1 }, { id: 'B', staff: 2 }]); // one part alone is the top voice
  const tenor = buildSourceWithVoicings(source({ upper: ['S', 'A', 'T'].map((voice, i) => ({ voice, notes: `${['C5', 'G4', 'E3'][i]}:64|r:64|r:64` })) })).voicings[0].exercise; whole(tenor); assert.equal(tenor.voices[2].staff, 2);
  assert.ok(!buildSourceWithVoicings(source({ upper: [{ voice: 'S', notes: 'r:64|r:64|r:64' }] })).voicings.some((v) => v.label === ORIGINAL_PARTS));
});
test('metres: which can be opened, their note values, beams and beats', () => {
  for (const m of ['4/4', '2/2', '3/4', '6/8', '12/8', '2/4', '3/2', '3/8', '9/8', '6/4', '4/2']) assert.ok(usableMetre(m), m);
  for (const m of ['5/4', '12/16', '4', '', 'constructor', '__proto__']) assert.ok(!usableMetre(m), m);
  assert.deepEqual(Object.keys(METRES), ['4/4', '2/2', '3/4', '6/8', '12/8'], 'the new ones are not offered for composing');
  for (const [metre, at, dur, ok] of [['9/8', [0, 1], [3, 1], true], ['9/8', [3, 2], [3, 1], true], ['9/8', [1, 2], [3, 2], false], ['9/8', [1, 1], [1, 2], true], ['6/4', [0, 1], [6, 1], true], ['6/4', [3, 1], [3, 1], true], ['6/4', [2, 1], [2, 1], false], ['6/4', [0, 1], [4, 1], false], ['4/2', [0, 1], [8, 1], true], ['4/2', [0, 1], [6, 1], true], ['4/2', [2, 1], [4, 1], false], ['4/2', [4, 1], [4, 1], true]]) assert.equal(fits(metre, at, dur), ok, `${metre} ${at} ${dur}`);
  const xml = (metre, notes) => { const { exercise } = buildSource(source({ metre, notes, figures: '' })); whole(exercise); return toMusicXml(exercise, { realisation: 'none' }); }, beams = (x) => [...x.matchAll(/<beam number="1">(\w+)</g)].map((m) => m[1][0]).join('');
  assert.equal(beams(xml('9/8', `${'C3:8 D3:8 E3:8 '.repeat(3).trim()}|C3:72`)), 'bcebcebce'); assert.equal(beams(xml('6/4', `${'C3:8 D3:8 '.repeat(6).trim()}|C3:96`)), 'bebebebebebe'); assert.equal(beams(xml('4/2', `C3:32 ${'C3:8 D3:8 '.repeat(2)}E3:64|C3:128`)), 'bcce');
  assert.match(xml('4/2', 'C3:128'), /<type>breve<\/type>/); assert.match(xml('4/2', 'C3:128'), /<beats>4<\/beats><beat-type>2</);
  assert.match(xml('9/8', 'r:72|C3:72'), /<rest measure="yes"\/>\s*<duration>18</); // one rest, though the length has no sign
  assert.match(xml('4/4', `${'C3:1 D3:1 E3:1 F3:1 '.repeat(8)}G3:3 A3:1 B3:6 C4:2 r:20`), /<type>64th<\/type>[^]*<beam number="4">[^]*<type>32nd<\/type>\s*<dot\/>[^]*<type>16th<\/type>\s*<dot\/>/);
  const beats = (metre) => buildTimeline(buildSource(source({ metre, notes: `C3:${sixteenths(metre)}`, figures: '' })).exercise, { metronome: true }).filter((e) => e.type === 'beat').length;
  assert.deepEqual(['9/8', '6/4', '4/2'].map(beats), [3, 2, 4]);
});
test('figurations keep the bars full in every metre', () => {
  for (const metre of ['9/8', '6/4', '4/2', '2/4', '3/2', '3/8']) {
    const beat = toNumber(METRES[metre].beat) * 16, n = sixteenths(metre) / beat, bass = ['C3', 'F3', 'D3', 'G3', 'E3', 'A3', 'F3', 'G3'], notes = Array.from({ length: 8 }, (_, b) => (b === 7 ? `C3:${sixteenths(metre)}` : Array.from({ length: n }, (_, k) => `${bass[(b * n + k) % 8]}:${beat}`).join(' '))).join('|').replace(`C3:${sixteenths(metre)}`, metre === '9/8' ? 'C3:48~ C3:24' : `C3:${sixteenths(metre)}`), { exercise } = buildSource(source({ metre, notes, figures: '' }));
    let painted = 0;
    for (const m of MANNERS) { const out = figurate(exercise, { ...mannerChoice(m.id), amount: 'all' }); whole(out); assert.equal(out.metre, metre); assert.equal(out.bars, 8); if (out !== exercise) painted++; }
    assert.ok(painted > 5, `${metre} ${painted}`); assert.ok(drillSettings(exercise));
  }
});
test('the chords rest where the bass rests for a bar or more', () => {
  const { exercise: x } = buildSource(source({ notes: 'C3:16 r:16 G3:32|C3:32 r:32|r:64|r:64|C3:64', figures: '' })); whole(x);
  const sounds = (q) => x.notes.S.some((n) => n.pitch && toNumber(n.start) <= q && toNumber(add(n.start, n.dur)) > q);
  assert.deepEqual([0, 1, 2, 4, 6, 8, 12, 15.5, 16].map(sounds), [true, true, true, true, false, false, false, false, true]); // over a short rest the hand stays
  assert.ok(!buildSource(source({ notes: 'r:64|r:64|C3:64', figures: '' })).exercise.notes.S.some((n) => n.pitch && toNumber(n.start) < 8));
});
test('basses of any height, and keys with seven signs', () => {
  for (const [notes, upper] of [['C2:32 D2:32|G1:32 C1:32', true], ['C0:64|G0:64', true], ['A4:32 C5:32|G5:32 C6:32', false], ['C3:32 A4:32|C3:64', true]]) { const { exercise: x } = buildSource(source({ notes, figures: '' })); whole(x); assert.equal(x.notes.S.some((n) => n.pitch), upper, notes); assert.equal(x.notes.B.filter((n) => n.pitch).map((n) => pitchName(n.pitch)).join(), notes.match(/[A-G]\d/g).join()); }
  for (const [tonic, mode, fifths, bass] of [['C#', 'major', 7, 'C#3:32 G#3:32|C#3:64'], ['Cb', 'major', -7, 'Cb3:32 Gb3:32|Cb3:64'], ['A#', 'minor', 7, 'A#2:32 E#3:32|A#2:64'], ['Ab', 'minor', -7, 'Ab2:32 Eb3:32|Ab2:64'], ['G#', 'minor', 5, 'G#2:32 D#3:32|G#2:64']]) {
    const { exercise: x } = buildSource(source({ key: { tonic, mode }, fifths, notes: bass, figures: mode === 'minor' ? (fifths > 5 || tonic === 'G#' ? '32=##|' : '32=n|') : '32=7|' })); whole(x);
    assert.equal(pitchName({ ...x.key.tonic, octave: '' }), tonic); assert.equal(x.notes.B.at(-1).pitch.step, tonic[0]);
    if (mode === 'minor' && fifths > 0) { const h = x.harmonies[1]; assert.ok(h.tones.some((d) => samePc(degreePc(h.key, d), { step: degreePc(x.key, '#7').step, alter: 2 }))); }
    for (const t of readableTonics(x)) whole(transposeExercise(x, parseTonic(t)));
    const drill = drillSettings(x); if (drill) assert.ok(TONICS[mode].includes(drill.key.tonic));
  }
});
test('a chord that no related key can name gets a key of its own', () => {
  const x = buildSource(source({ notes: 'C3:64|F#3:64|B2:64|C3:64', figures: '|0=#6/#|0=##5/#|' })).exercise; whole(x);
  for (const h of x.harmonies) assert.ok(h.bass && h.tones.length > 1, h.id);
  assert.ok(x.keys.every((k) => k.relation));
});
test('where no position of the hand is found, bass and figures stand alone, and it is said', () => {
  const { exercise: x, report } = buildSource(source({ fifths: -7, key: { tonic: 'Cb', mode: 'major' }, notes: 'E##3:64', figures: '0=6' })); whole(x);
  assert.ok(!x.notes.S.some((n) => n.pitch)); assert.equal(text(x.harmonies[0].figures), '6'); assert.equal(report.findings[0].message, 'No position of the hand was found for this chord, bar 1');
  const say = translator(de); assert.equal(say(report.findings[0].message), 'Für diesen Akkord wurde kein Griff gefunden, Takt 1'); assert.equal(say(ORIGINAL_PARTS), 'Die Originalstimmen');
});
test('what is printed is played: the fifth of a 6/5 is never left out, and where it cannot be played it is said', () => {
  const C = (x) => x.harmonies.find((h) => text(h.figures) === '6/5'), bass = ['C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'B3', 'Eb3', 'Bb2', 'A2'];
  for (const first of bass) for (const next of bass) for (const before of ['', '6', '7']) {
    const { exercise: x } = buildSource(source({ fifths: -1, notes: `${next}:32 ${first}:32|${next}:64`, figures: `${before && `0=${before} `}32=6/5|` })), h = C(x), fifth = degreePc(h.key, h.bass), sounds = ['S', 'A', 'T'].map((v) => x.notes[v].find((n) => toNumber(n.start) <= 2 && toNumber(add(n.start, n.dur)) > 2)?.pitch);
    assert.ok(sounds.some((p) => p && ('CDEFGAB'.indexOf(p.step) - 'CDEFGAB'.indexOf(fifth.step) + 7) % 7 === 4), `${next} ${first} ${before}`);
  }
  const { report } = buildSource(source({ notes: 'C3:64|C3:64|C3:64', figures: '0=7/6/5/4|0=6/5/#4/2|' })); assert.ok(report.findings.some((f) => f.message === 'Not every figure could be played in this chord, bar 1'));
  assert.equal(translator(de)('Not every figure could be played in this chord, bar 1'), 'In diesem Akkord ließ sich nicht jede Ziffer greifen, Takt 1');
});
test('the original parts stay as they are under every figuration', () => {
  const r = buildSourceWithVoicings(source({ upper: [{ voice: 'S', notes: 'C5:16 B4:16 C5:32|D5:32 B4:32|C5:64' }, { voice: 'A', notes: 'G4:32 G4:32|G4:64|G4:64' }, { voice: 'T', notes: 'E4:32 C4:32|C4:32 D4:32|E4:64' }] })), own = r.voicings[0].exercise; let painted = 0;
  for (const m of MANNERS) { const choice = { ...mannerChoice(m.id), amount: 'all' }, before = JSON.stringify(own); assert.equal(JSON.stringify(figurate(own, choice)), before, m.id); if (figurate({ ...own, piece: { ...own.piece, original: false } }, choice) !== own) painted++; }
  assert.ok(painted > 5);
});
test('made-up sources of every kind open, in every version', () => {
  const figures = ['6', '7', '6/5', '4/3', '4/2', '#', 'b', 'n', '9', '9/6', '7/6', '5/4', '6/4', '#6', 'b7', '##', 'bb', '9/7/5', '7/#4/2', '6/b', '5/2', '10/8', ''], metres = ['4/4', '2/2', '3/4', '6/8', '12/8', '2/4', '3/2', '3/8', '9/8', '6/4', '4/2'];
  for (let i = 0; i < 88; i++) {
    const r = rng(i, 'source'), metre = metres[i % 11], length = sixteenths(metre), bars = r.pick([1, 2, 5, 9]), signs = r.int(15) - 7, units = r.pick([[16], [8, 16], [1, 2, 3, 5, 7, 16], [2, 6, 24]]), wild = r.int(3) === 0;
    const voice = (low) => Array.from({ length: bars }, () => { const out = []; for (let left = length; left;) { const d = Math.min(left, r.pick(units)); out.push(r.int(9) ? `${r.pick([...'CDEFGAB'])}${wild ? r.pick(['', '#', 'b', '##', 'bb']) : ''}${low + r.int(2)}:${d}${r.int(8) ? '' : '~'}` : `r:${d}`); left -= d; } return out.join(' '); }).join('|'), notes = voice(r.pick([1, 2, 2, 3, 4]));
    if (!/[A-G]/.test(notes)) continue;
    const over = notes.split('|').map((bar) => { let t = 0; return bar.split(' ').map((w) => { const f = r.int(2) ? `${t}=${r.pick(figures)}` : ''; t += Number(/:(\d+)/.exec(w)[1]); return f; }).filter(Boolean).join(' '); }).join('|');
    const made = buildSourceWithVoicings(source({ metre, fifths: signs, key: { tonic: ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'][signs + 7], mode: 'major' }, notes, figures: over, given: r.pick(['printed', 'parts', 'octave']), ...(r.int(2) ? { upper: ['S', 'A', 'T'].slice(r.int(3)).map((v) => ({ voice: v, notes: voice({ S: 5, A: 4, T: 3 }[v]) })) } : {}) }));
    for (const v of [made, ...made.voicings]) whole(v.exercise);
    const bass = attacks(made.exercise).filter((a) => a.voice === 'B'); assert.ok(bass.length && bass.every((a) => Number.isInteger(a.midi)));
  }
});
test('96 bars are built without holding up the page', () => {
  const notes = Array(96).fill('C3:8 D3:8 E3:8 F3:8 G3:8 A3:8 B3:8 C4:8').join('|'), figures = Array(96).fill('8=4/3 16=6 24=6/5 32=7 40=6 48=6/5').join('|'), from = performance.now();
  const r = buildSourceWithVoicings(source({ notes, figures })); assert.equal(r.exercise.bars, 96); assert.ok(r.voicings.length);
  assert.ok(performance.now() - from < 6000, 'measured: 0.4 s'); // generous, for a busy machine
});
test('a damaged source is refused, and nothing foreign comes through', () => {
  const bad = (more, why) => assert.throws(() => buildSource(source(more)), (e) => e.code === 'DAMAGED_SOURCE', why);
  for (const x of [null, 3, 'x', [], {}]) assert.throws(() => cleanSource(x), { code: 'DAMAGED_SOURCE' });
  bad({ version: 2 }, 'version'); bad({ metre: '5/4' }, 'metre'); bad({ metre: 'constructor' }, 'metre'); bad({ fifths: 8 }, 'signature'); bad({ key: { tonic: 'H', mode: 'major' } }, 'key'); bad({ key: null }, 'key'); bad({ notes: 'C3:64|C3:63', figures: '' }, 'short bar'); bad({ notes: 'C3:64|', figures: '' }, 'empty bar');
  bad({ notes: '<b>:64', figures: '' }, 'word'); bad({ notes: 'r:64', figures: '' }, 'only rests'); bad({ figures: '0=6' }, 'bars of figures'); bad({ figures: '64=6||' }, 'behind the bar'); bad({ figures: '0=x||' }, 'figure'); bad({ notes: Array(64).fill('C3:64').join('|'), figures: Array(64).fill(Array.from({ length: 64 }, (_, t) => `${t}=6`).join(' ')).join('|') }, 'more figures than anybody writes'); bad({ notes: Array(97).fill('C3:64').join('|'), figures: '' }, 'too long'); bad({ upper: [{ voice: 'B', notes: 'C4:64|C4:64|C4:64' }] }, 'voice'); bad({ upper: [{ voice: 'S', notes: 'C4:64' }] }, 'length of a part');
  const clean = cleanSource({ ...source(), evil: 1, title: 'a\u0000b', given: 'evil', tempo: 9999, firstBar: 'x' });
  assert.ok(!('evil' in clean)); assert.equal(clean.title, 'a b'); assert.equal(clean.given, 'printed'); assert.equal(clean.tempo, 240); assert.equal(clean.firstBar, 1); assert.equal(midi(buildSource(source()).exercise.notes.B[0].pitch), 48);
});
test('an imported piece gets the analysis of the library; bass, figures and the original parts stay as they are', () => {
  const upper = [{ voice: 'S', notes: 'G4:16 B4:16 C5:16 D5:16|C5:16 B4:48|C5:64' }], built = buildSourceWithVoicings(source({ upper })), seen = analysed(built), all = (r) => [r, ...r.voicings];
  assert.ok(seen.voicings.some((v) => v.label === ORIGINAL_PARTS));
  all(seen).forEach((v, i) => {
    const before = all(built)[i].exercise; whole(v.exercise);
    assert.ok(v.exercise.outline); assert.deepEqual(v.exercise.notes, before.notes); assert.deepEqual(v.exercise.harmonies.map((h) => h.figures), before.harmonies.map((h) => h.figures));
  });
  for (const more of [{ notes: 'C3:64', figures: '' }, { notes: 'r:64|C3:64', figures: '|' }]) for (const v of all(analysed(buildSourceWithVoicings(source(more))))) whole(v.exercise); // one bar, and a bar of rest
});
