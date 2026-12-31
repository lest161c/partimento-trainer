// Motets outside the composer: the choice, the score, the parts of the page that need no browser. Works on the example in tests/fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { generate } from '../src/generate.js';
import { figureText } from '../src/engine/figures.js';
import { toMusicXml, parseMusicXml } from '../src/xml/index.js';
import { modeDegree } from '../src/xml/degrees.js';
import { CHURCH_MODES, churchPc, churchSignature } from '../src/shared/motet.js';
import { MANNERS_READY } from '../src/ui/controls.js';
import { GENRES, genreSettings, isGenre } from '../src/shared/genres.js';
import { TONICS } from '../src/shared/constants.js';
import { toNumber } from '../src/shared/fraction.js';
import { degreePc, midi, samePc, samePitch, signatureAlter } from '../src/shared/pitch.js';
import { normaliseSettings, parseTonic } from '../src/shared/settings.js';
import { completeSettings, makeHash, readHash, completeView } from '../src/ui/storage.js';
import { cleanChoice, FIGURATIONS, MANNERS, mannerChoice } from '../src/figuration/index.js';
import { blockTitle } from '../src/ui/form-map.js';
import { figureFits, motetChoice, ornamentMotet, overLowest, withLowest } from '../src/ui/motet.js';
import { nextFiguration } from '../src/ui/figure-menu.js';
import { toMidi } from '../src/ui/midi.js';
import { blockHint, indexExercise } from '../src/ui/position.js';
import { incipitOf } from '../src/ui/pieces.js';
import { keyOfPiece, keyOfSettings, keyText } from '../src/ui/text.js';
import { readableTonics, transposeExercise } from '../src/ui/transpose.js';
import { example } from './ui/motet-shelf.mjs';

const key = (tonic, mode) => ({ tonic, mode }), codes = (r) => r.issues.map((i) => i.id);

test('the genre gives settings without issues, in every key, and they stay what they are', () => {
  for (const mode of ['major', 'minor']) for (const tonic of TONICS[mode]) {
    const wish = genreSettings('motet', { key: key(tonic, mode), seed: 5 }), once = normaliseSettings(wish), again = normaliseSettings(once.settings);
    assert.deepEqual(once.issues, []); assert.deepEqual(again.issues, []); assert.deepEqual(again.settings, once.settings);
    assert.deepEqual([once.settings.form.id, once.settings.bars, once.settings.metre, once.settings.texture.voices, once.settings.genre, once.settings.motet.manner], ['points', 24, '2/2', 4, 'motet', 'palestrina']);
    assert.ok(once.settings.tempo >= 50 && once.settings.tempo <= 60);
  }
});
test('the church mode decides the third before the key is spelled; blocks, styles and keys of others are no complaint', () => {
  const wish = genreSettings('motet', { key: key('Db', 'major') });
  const r = normaliseSettings({ ...wish, motet: { churchMode: 'dorian', manner: 'palestrina' }, style: 'ren_dance', closing: 'ren_landini', surplus: 'draw', modulation: { enabled: true, targets: ['V'], means: ['tenorclausula'] } });
  assert.deepEqual(r.settings.key, key('C#', 'minor')); assert.deepEqual(codes(r), ['motet_mode', 'tonic_respelled']); assert.deepEqual(normaliseSettings(r.settings).issues, []);
  assert.ok(isGenre('motet', { ...wish, metre: '4/4' })); assert.ok(!isGenre('motet', { ...wish, metre: '3/4' })); assert.ok(!isGenre('pavane', { ...genreSettings('pavane'), metre: '4/4' }));
  assert.equal(normaliseSettings({ ...genreSettings('pavane'), motet: { churchMode: 'dorian' } }).settings.motet, undefined);
  for (const g of GENRES) if (g.id !== 'motet') assert.equal('motet' in genreSettings(g.id), false);
});
test('only manners that can be composed are on offer', () => assert.deepEqual(Object.keys(MANNERS_READY).filter((m) => MANNERS_READY[m]), ['palestrina', 'monteverdi', 'schuetz', 'praetorius']));

test('links and saved settings keep the choices of a motet; an old link still gives the old piece', () => {
  const settings = { ...genreSettings('motet', { key: key('G', 'minor') }), motet: { churchMode: 'dorian', manner: 'palestrina' } };
  assert.deepEqual(completeSettings(settings).motet, settings.motet); assert.equal('motet' in completeSettings({}), false);
  const back = readHash(makeHash({ settings, view: completeView({}), shown: { settings, tonic: 'A', voicing: 0 }, open: true }));
  assert.deepEqual([back.settings.motet, back.shown.settings.motet, back.shown.tonic], [settings.motet, settings.motet, 'A']);
  const over = { ...settings, motet: { churchMode: 'auto', manner: 'praetorius', tune: 'gelobet' } }; assert.deepEqual(completeSettings(over).motet, over.motet); // the chorale that was chosen
  assert.deepEqual(readHash(makeHash({ settings: over, view: completeView({}), shown: { settings: over, tonic: 'A', voicing: 0 }, open: true })).shown.settings.motet, over.motet);
  // Settings as the genre Motet made them before there were points of imitation, and the notes of that time.
  const old = { version: 1, key: key('D', 'minor'), language: 'renaissance', metre: '2/2', bars: 24, style: 'ren_motet', difficulty: 3, blocks: ['ren_fauxbourdon', 'seq_step76', 'ren_basis'].map((id) => ({ id, weight: 2 })), modulation: { enabled: true, targets: ['III', 'iv', 'VII'], count: 'auto', means: 'auto' },
    texture: { voices: 4, position: 'auto', handSpan: 'ninth' }, bassDiminution: 'style', upperDiminution: 'style', pace: 'auto', closing: 'auto', tempo: 63, seed: 3, genre: 'motet', form: { id: 'period', returns: 'same' } };
  const { exercise } = generate(completeSettings(old));
  assert.equal(createHash('sha256').update(JSON.stringify(exercise.notes)).digest('hex').slice(0, 16), '0e477b96acbf0aaa');
  assert.equal(exercise.title, 'Motet in D minor'); assert.equal(exercise.motet, undefined); assert.equal(keyText(keyOfPiece(exercise)), 'D minor');
});

test('degrees are counted in the church mode', () => {
  assert.deepEqual([['dorian', '#6'], ['dorian', '6'], ['dorian', '#7'], ['phrygian', 'b2'], ['lydian', '#4'], ['mixolydian', 'b7'], ['mixolydian', '7'], [undefined, '#6']].map(([m, d]) => modeDegree(m, d)), ['6', 'b6', '#7', '2', '4', '7', '#7', '#6']);
  for (const [name, m] of Object.entries(CHURCH_MODES)) for (const t of TONICS[m.key]) for (let i = 0; i < 7; i++) { // the signature needs no accidental in the scale
    const pc = churchPc(name, parseTonic(t), i), sig = churchSignature(name, parseTonic(t)); if (Math.abs(sig) <= 7) assert.equal(pc.alter, signatureAlter(sig, pc.step), `${t} ${name}`);
  }
});

test('score: mode, rests of all voices, labels of points and cadences, figures as written', () => {
  const ex = example(), xml = toMusicXml(ex, { sharedStems: true, degreeStyle: 'circled' }), p = parseMusicXml(xml);
  assert.match(xml, /<fifths>0<\/fifths><mode>dorian<\/mode>/); assert.ok(!xml.includes('print-object="no"><rest') && !/<note id="[^"]*" print-object="no">/.test(xml));
  assert.deepEqual(p.words.map((w) => w.text).sort(), ['Cadence on D', 'D Dorian', 'Point 1']);
  assert.deepEqual(p.figures.map((f) => figureText(f.figures)), ex.harmonies.filter((h) => h.figures.length).map((h) => figureText(h.figures)));
  for (const [v, n] of Object.entries({ S: 1, A: 2, T: 3, B: 5 })) assert.deepEqual(p.notes[n].map((x) => [x.id, x.start, x.dur, x.pitch]), ex.notes[v].map((x) => [x.id, x.start, x.dur, x.pitch]));
  // the lowest voice alone, for "Bass only"
  const low = parseMusicXml(toMusicXml(overLowest(ex), { realisation: 'none', movingClef: true })); assert.deepEqual(low.notes[1].map((n) => n.id), ex.lowest.map((n) => n.id));
  const high = overLowest({ ...ex, lowest: ex.lowest.map((n, i) => (i ? n : { ...n, pitch: { step: 'A', alter: 0, octave: 4 } })) }), text = toMusicXml(high, { realisation: 'none', movingClef: true });
  assert.deepEqual([...text.matchAll(/<sign>(.)<\/sign>/g)].map((m) => m[1]), ['G', 'F']); assert.ok(parseMusicXml(text));
  assert.deepEqual([...toMusicXml(high, { realisation: 'none' }).matchAll(/<sign>(.)<\/sign>/g)].map((m) => m[1]), ['F']);
});
test('degrees stand only under the lowest sounding note', () => {
  const ex = example(), p = parseMusicXml(toMusicXml(ex));
  for (const l of p.lyrics) { const t = toNumber(l.start), h = ex.harmonies.find((x) => toNumber(x.start) === t), low = ex.lowest.find((n) => toNumber(n.start) <= t && toNumber(n.start) + toNumber(n.dur) > t); assert.ok(h && samePc(low.pitch, degreePc(h.key, h.bass))); }
  assert.equal(new Set(p.lyrics.map((l) => l.start.join())).size, p.lyrics.length);
});

test('page: names, hints, entries, stepping, the lowest voice beside the others', () => {
  const ex = example(), i = indexExercise(withLowest(ex));
  assert.equal(keyText(keyOfPiece(ex)), 'D Dorian'); assert.equal(keyText(i.at(10).key.key), 'D Dorian'); assert.equal(keyText(i.at(10).harmony.key), 'D Dorian'); assert.equal(keyText(keyOfSettings(ex.settings)), 'D Dorian');
  assert.deepEqual(i.entries.map((e) => [e.voice, e.q, e.id]), ex.motet.points[0].entries.map((e) => [e.voice, toNumber(e.start), e.notes[0]]));
  assert.equal(blockHint(ex, ex.blocks[0]), 'The motif enters in: tenor, alto, soprano, bass.'); assert.equal(blockHint(ex, ex.blocks[1]), 'Full cadence. Soprano: cantizans, 8 7 8. Tenor: tenorizans, 2 1. Bass: bassizans, 5 1.');
  assert.equal(i.steps[0], 0); assert.equal(i.steps.length, new Set(i.steps).size); assert.equal(i.step(0, 1), 4);
  for (let q = 0; q < i.length; q += 0.5) { const now = i.at(q).notes, low = now.filter((n) => n.voice === 'L'); assert.equal(low.length, 1); assert.equal(low[0].midi, Math.min(...now.map((n) => n.midi))); }
  assert.equal(incipitOf(ex).length, Math.min(9, ex.lowest.length)); assert.deepEqual(Object.keys(ex.notes).sort(), ['A', 'B', 'S', 'T']);
  const m = toMidi(ex); assert.equal((m[10] << 8) | m[11], 5); // the lowest line is no fifth track
});
test('another key moves everything a motet has', () => {
  const ex = { ...example() }; ex.settings = { ...ex.settings, motet: { ...ex.settings.motet, churchMode: 'auto' } };
  for (const t of readableTonics(ex)) {
    const m = transposeExercise(ex, parseTonic(t)), up = midi(m.notes.T[0].pitch) - midi(ex.notes.T[0].pitch), name = keyText(keyOfPiece(m));
    assert.equal(m.fifths, churchSignature('dorian', parseTonic(t))); assert.deepEqual(m.churchMode, { name: 'dorian', final: parseTonic(t) }); if (t !== 'D') assert.equal(m.settings.motet.churchMode, 'dorian'); // "automatic" means another mode on another final
    assert.equal(m.title, `Motet in ${t} Dorian`); assert.match(name, / Dorian$/); assert.deepEqual(m.motet, ex.motet);
    m.lowest.forEach((n, k) => { assert.equal(midi(n.pitch) - midi(ex.lowest[k].pitch), up); }); if (t !== 'D') assert.equal(m.blocks[1].label, `Cadence on ${t}`);
    const xml = parseMusicXml(toMusicXml(m)); assert.deepEqual(xml.fifths, [{ bar: 1, fifths: m.fifths }]);
    assert.deepEqual(m.harmonies.map((h) => h.figures.map((f) => f.number)), ex.harmonies.map((h) => h.figures.map((f) => f.number)));
  }
  assert.ok(readableTonics(ex).length >= 10); assert.deepEqual(transposeExercise(transposeExercise(ex, parseTonic('A')), parseTonic('D'), ex).harmonies, ex.harmonies);
  assert.equal(blockTitle({ motet: {} }, { label: 'Cadence on Bb' }), 'Cadence on B♭');
});
test('several figures or a manner in a motet: its divisions only, cadences and lower voices as composed', () => {
  const ex = example(), same = (o) => assert.deepEqual([o.notes.A, o.notes.T, o.notes.B, o.harmonies, o.lowest], [ex.notes.A, ex.notes.T, ex.notes.B, ex.harmonies, ex.lowest]);
  const mixed = ornamentMotet(ex, { manner: 'own', patterns: ['passing', 'trill', 'neighbour', 'alberti'], amount: 'all' }); same(mixed); assert.ok(mixed.figuration.patterns.length > 1 && !mixed.figuration.patterns.includes('alberti'));
  for (const m of MANNERS) { const c = motetChoice(mannerChoice(m.id)), o = ornamentMotet(ex, mannerChoice(m.id)); assert.ok(c.manner === 'own' && c.patterns.every((id) => figureFits(id, true))); same(o); if (!c.patterns.length) assert.equal(o, ex); }
});
test('figurations: only divisions of the top voice, in the notes of the mode', () => {
  const ex = example();
  for (const f of FIGURATIONS) {
    const o = ornamentMotet(ex, { kind: f.id, where: 'all', pace: 'auto', model: false });
    if (!figureFits(f.id, true)) { assert.equal(o, ex); continue; }
    assert.deepEqual([o.notes.A, o.notes.T, o.notes.B, o.harmonies], [ex.notes.A, ex.notes.T, ex.notes.B, ex.harmonies]);
    const own = new Set(ex.notes.S.filter((n) => n.pitch).map((n) => n.pitch.step + n.pitch.alter)); for (const n of o.notes.S) if (n.pitch) assert.ok(n.pitch.alter === 0 || own.has(n.pitch.step + n.pitch.alter), `${f.id} ${JSON.stringify(n.pitch)}`);
    const entry = indexExercise(o).entries.find((e) => e.voice === 'S'); assert.ok(o.notes.S.some((n) => n.id === entry.id && n.pitch && toNumber(n.start) === entry.q));
  }
  assert.notDeepEqual(ornamentMotet(ex, { kind: 'neighbour', where: 'all', pace: 'auto', model: false }).notes.S, ex.notes.S);
  let now = cleanChoice({}); const round = []; do { round.push(now.patterns[0] ?? 'none'); now = nextFiguration(now, 1, true); } while (now.patterns.length && round.length < 40); assert.deepEqual(round, ['none', 'turn', 'trill', 'passing', 'neighbour', 'division']);
  assert.deepEqual(nextFiguration(cleanChoice({})).patterns, ['arp_up']); assert.ok(samePitch(ex.notes.B.find((n) => n.pitch).pitch, ex.lowest.find((n) => toNumber(n.start) === 20).pitch));
});
