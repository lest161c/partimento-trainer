// Parts of the interface that need no browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTimeline, attacks, secondsPerQuarter } from '../../src/ui/timeline.js';
import { indexExercise, blockHint } from '../../src/ui/position.js';
import { transposeExercise } from '../../src/ui/transpose.js';
import { toMidi } from '../../src/ui/midi.js';
import { Player } from '../../src/ui/player.js';
import { completeSettings, completeView, makeHash, readHash, viewFor, VIEW_DEFAULTS } from '../../src/ui/storage.js';
import { CIRCLE, allKeys, figureRows, nextTonic, relatedKey, keyText } from '../../src/ui/text.js';
import { PREVIEW_FILE, previewSource } from '../../tools/make-previews.mjs';
import { figuresFor } from '../../src/engine/figures.js';
import { TONICS, DEFAULT_SETTINGS, RANGES } from '../../src/shared/constants.js';
import { fifths, midi, dia } from '../../src/shared/pitch.js';
import { normaliseSettings, parseTonic } from '../../src/shared/settings.js';

const fixture = JSON.parse(readFileSync(new URL('../fixtures/example-exercise.json', import.meta.url)));
const near = (a, b) => Math.abs(a - b) < 1e-9;

test('timeline: sorted, tied notes joined, fixed order at equal times', () => {
  const t = buildTimeline(fixture, { countIn: true, metronome: true });
  const order = ['noteOff', 'bar', 'beat', 'key', 'block', 'harmony', 'noteOn', 'end'];
  for (let i = 1; i < t.length; i++) assert.ok(t[i].t > t[i - 1].t - 1e-9 && (!near(t[i].t, t[i - 1].t) || order.indexOf(t[i].type) >= order.indexOf(t[i - 1].type)), `event ${i}`);
  const starts = Object.values(fixture.notes).flat().filter((n) => n.pitch && !n.tieStop).length;
  assert.equal(t.filter((e) => e.type === 'noteOn').length, starts);
  assert.equal(t.filter((e) => e.type === 'noteOff').length, starts);
  assert.equal(t.filter((e) => e.type === 'beat').length, 4 + 32);
  assert.ok(near(t.find((e) => e.type === 'bar').t, 4 * secondsPerQuarter(fixture)));
  assert.equal(t.at(-1).type, 'end');
  assert.ok(near(buildTimeline(fixture, { speed: 0.5 }).at(-1).t, 2 * buildTimeline(fixture).at(-1).t));
});

test('position: harmony, key, block and stepping', () => {
  const i = indexExercise(fixture);
  assert.equal(i.at(0).key.relation, 'I'); assert.equal(i.at(4).key.relation, 'V');
  assert.equal(i.at(24).block.id, 'cad_compound'); // the later block owns a shared event
  assert.equal(i.at(31.9).notes.length, 4);
  let q = 0; const seen = [0];
  for (let k = 0; k < 40 && i.step(q, 1) !== q; k++) seen.push(q = i.step(q, 1));
  assert.deepEqual(seen, i.harmonies.map((h) => h.q0));
  assert.equal(i.step(seen[3], -1), seen[2]);
  assert.match(blockHint(fixture, i.at(4).block), /1 of C major = 4 of G major. New note: 7, F♯/);
});

test('transposition keeps intervals, spells correctly and recomputes the accidentals of figures', () => {
  for (const name of TONICS.major) {
    const t = transposeExercise(fixture, parseTonic(name));
    assert.equal(t.fifths, fifths(t.key)); assert.equal(t.settings.key.tonic, name);
    const move = midi(t.notes.S[0].pitch) - midi(fixture.notes.S[0].pitch), steps = dia(t.notes.S[0].pitch) - dia(fixture.notes.S[0].pitch);
    for (const v of ['S', 'A', 'T', 'B']) t.notes[v].forEach((n, k) => {
      assert.equal(midi(n.pitch) - midi(fixture.notes[v][k].pitch), move); assert.equal(dia(n.pitch) - dia(fixture.notes[v][k].pitch), steps);
      assert.ok(midi(n.pitch) >= RANGES[v][0] - 7 && midi(n.pitch) <= RANGES[v][1] + 7);
    });
    t.harmonies.forEach((h, k) => assert.deepEqual(h.figures, figuresFor(h.key, h, t.harmonies[k - 1], t.harmonies[k + 1], t.key), `${name} ${h.id}`));
  }
  const back = transposeExercise(transposeExercise(fixture, parseTonic('D')), parseTonic('C'));
  assert.deepEqual(back.notes, fixture.notes);
  assert.equal(transposeExercise(fixture, parseTonic('Eb')).title, 'Exercise in E-flat major');
  assert.match(transposeExercise(fixture, parseTonic('Eb')).blocks[1].label, /^To B-flat major$/);
});

test('MIDI: chunk lengths are right and every attack is present', () => {
  const m = toMidi(fixture), text = (i, n) => String.fromCharCode(...m.slice(i, i + n));
  assert.equal(text(0, 4), 'MThd'); assert.equal((m[10] << 8) | m[11], 5);
  let p = 14, tracks = 0, ons = 0;
  while (p < m.length) {
    assert.equal(text(p, 4), 'MTrk');
    const n = ((m[p + 4] << 24) | (m[p + 5] << 16) | (m[p + 6] << 8) | m[p + 7]) >>> 0;
    for (let k = p + 8; k < p + 8 + n; k++) if ((m[k] & 0xf0) === 0x90) ons++;
    assert.deepEqual([...m.slice(p + 8 + n - 3, p + 8 + n)], [0xff, 0x2f, 0]);
    p += 8 + n; tracks++;
  }
  assert.equal(p, m.length); assert.equal(tracks, 5);
  assert.ok(ons >= attacks(fixture).length);
});

test('player: schedule, loop and pause against a hand-driven clock', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let now = 0;
  const heard = [];
  const audio = { start: async () => {}, now: () => now, latency: () => 0, note: (m, at, d, v) => heard.push([m, at, d, v]), click: () => {}, silence: () => {} };
  const p = new Player({ audio });
  p.load(fixture); p.countIn = false;
  const run = (s) => { for (let k = 0; k < s / 0.04; k++) { now += 0.04; t.mock.timers.tick(40); } };
  const total = 32 * secondsPerQuarter(fixture);
  await p.play(); run(total + 0.5);
  assert.equal(p.state, 'stopped'); assert.equal(heard.length, attacks(fixture).length);
  heard.length = 0; p.loop = { from: 8, to: 12 }; p.repeat = true;
  await p.play(); run(4 * secondsPerQuarter(fixture) * 2.5);
  assert.equal(p.state, 'playing'); assert.ok(p.position() >= 8 && p.position() < 12);
  const inBar = attacks(fixture).filter((a) => a.start < 12 && a.end > 8).length;
  assert.equal(heard.length, inBar * 3);
  p.pause(); const q = p.q; run(1); assert.equal(p.position(), q); assert.equal(p.state, 'paused');
  p.setSpeed(0.5); assert.equal(p.position(), q);
  p.stop(); assert.equal(p.q, 8);
});

test('link and storage: round trip, damaged and foreign input', () => {
  const state = { settings: completeSettings({ key: { tonic: 'Bb', mode: 'minor' }, seed: 99 }), view: completeView({ figures: 'none' }), shown: { settings: completeSettings({ seed: 3 }), tonic: 'F', voicing: 2 }, open: true };
  assert.deepEqual(readHash(makeHash(state)), state);
  // links made before the shown exercise had settings of its own
  const { shown, ...old } = state;
  assert.deepEqual(readHash(makeHash({ ...old, tonic: 'F' })).shown, { settings: state.settings, tonic: 'F', voicing: 0 });
  const several = { manner: 'own', patterns: ['r_waltz', 'trill', 'turn'], amount: 'few', pace: 'slow', model: true, turn: 2 }, view = completeView({ figuration: several });
  assert.deepEqual(view.figuration, several); assert.deepEqual(readHash(makeHash({ ...state, view })).view.figuration, several);
  view.figuration.patterns.push('slide'); assert.equal(several.patterns.length, 3); assert.deepEqual(VIEW_DEFAULTS.figuration.patterns, []);
  // links made when there was one figuration for the whole piece
  const once = (figuration) => readHash(makeHash({ ...state, view: { ...state.view, figuration } })).view.figuration;
  assert.deepEqual(once({ kind: 'alberti', pace: 'slow', where: 'all', model: false }), { ...VIEW_DEFAULTS.figuration, patterns: ['alberti'], amount: 'all', pace: 'slow' });
  assert.deepEqual(once({ kind: 'none', pace: 'auto', where: 'all', model: false }).patterns, []);
  for (const bad of [null, 3, 'trill', [], { patterns: {} }, { patterns: ['evil', null] }]) assert.deepEqual(once(bad), VIEW_DEFAULTS.figuration);
  assert.equal(readHash(''), null); assert.equal(readHash('#other'), null);
  assert.throws(() => readHash('#s=AAAA')); assert.throws(() => readHash('#s=%%%'));
  assert.deepEqual(completeView({ figures: 'huge', size: 'x', play: { speed: 99, reveal: 3 } }), { ...VIEW_DEFAULTS, play: { ...VIEW_DEFAULTS.play, speed: 1.5 } });
  for (const bad of [null, 5, [], { blocks: 7, key: null, modulation: { targets: 'V' }, texture: 3 }]) assert.doesNotThrow(() => normaliseSettings(completeSettings(bad)));
  assert.deepEqual(completeSettings({}), DEFAULT_SETTINGS);
});

test('circle of fifths holds every key once; next key goes round it', () => {
  for (const mode of ['major', 'minor']) {
    assert.deepEqual([...CIRCLE[mode]].sort(), [...TONICS[mode]].sort());
    let t = CIRCLE[mode][0]; const seen = new Set();
    for (let i = 0; i < 12; i++) { seen.add(t); t = nextTonic(t, mode); }
    assert.equal(seen.size, 12); assert.equal(t, CIRCLE[mode][0]);
  }
  assert.equal(allKeys().length, 24);
  assert.equal(keyText(relatedKey({ tonic: parseTonic('Ab'), mode: 'major' }, 'IV')), 'D♭ major');
  assert.deepEqual(figureRows([{ number: 6, accidental: 1 }, { number: null, accidental: 0 }]), ['♯6', '♮']);
});

test('pictures on the settings page agree with the pattern data (npm run build renews them)', () => {
  assert.equal(readFileSync(PREVIEW_FILE, 'utf8'), previewSource());
});

test('a romantic combination brings the piano and all voices, and gives back what was there before', () => {
  const usual = completeView({}), look = (v) => [v.sound, v.realisation], piano = viewFor(usual, 'romantic');
  assert.deepEqual(look(usual), ['plucked', 'guide']); assert.deepEqual(look(piano), ['piano', 'full']);
  assert.deepEqual(viewFor(completeView(JSON.parse(JSON.stringify(piano))), 'baroque'), usual, 'also after a reload');
  assert.deepEqual(look(viewFor({ ...piano, realisation: 'guide' }, 'romantic')), ['piano', 'guide'], 'a change of the reader stays');
  assert.deepEqual(look(viewFor({ ...piano, sound: 'harp' }, 'baroque')), ['harp', 'guide']);
  assert.deepEqual(look(viewFor(completeView({ sound: 'organ', realisation: 'none' }), 'romantic')), ['organ', 'none']);
  assert.deepEqual(completeView({ before: { sound: 'x', other: 1 } }).before, {});
});
