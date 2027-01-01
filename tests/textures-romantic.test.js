// Textures for the piano (piano.js, from the branch romantic) and how the romantic manners use them, measured against Chopin and Grieg.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGURATIONS, FIGURATION_BY_ID, figurate, mannerChoice } from '../src/figuration/index.js';
import { generate } from '../src/generate.js';
import { buildPiece } from '../src/library/build.js';
import { METRES } from '../src/shared/constants.js';
import { add, cmp, eq, mod, toNumber } from '../src/shared/fraction.js';
import { degreePc, midi, pcDegree } from '../src/shared/pitch.js';
import { loudReturn } from '../src/shared/returns.js';
import { genreFiguration, genreSettings } from '../src/shared/genres.js';
import { toMusicXml, parseMusicXml } from '../src/xml/index.js';

const settings = (x) => generate({ bars: 8, seed: 5, ...x }).exercise, kinds = FIGURATIONS.filter((f) => f.id !== 'none');
const sources = [settings({}), settings({ metre: '6/8', style: 'siciliana' }), settings({ texture: { voices: 2 } }), settings({ language: 'impressionist' })];
function whole(ex, name) {
  for (const { id } of ex.voices) {
    let t = [0, 1];
    for (const n of ex.notes[id]) {
      assert.ok(eq(n.start, t), `${name} ${id}: gap at ${toNumber(t)}`); t = add(n.start, n.dur);
      assert.ok(cmp(add(mod(n.start, METRES[ex.metre].bar), n.dur), METRES[ex.metre].bar) <= 0, `${name}: note over the bar line`);
    }
    assert.ok(eq(t, ex.length), `${name} ${id}: length`);
  }
}
const harmonyAt = (ex, t) => ex.harmonies.findLast((h) => cmp(h.start, t) <= 0);

// Romantic textures for the piano
const dances = ['waltz_low', 'mazurka_low', 'low_gymnopedie', 'march'], romantic = kinds.filter((f) => f.group === 'romantic'), sounding = (ex, v) => (ex.notes[v] ?? []).filter((n) => n.pitch), all = (n) => [n.pitch, ...(n.with ?? [])].map((p) => midi(p));
const scenes = [['4/4', 'G', 'major', 4], ['3/4', 'A', 'minor', 3], ['6/8', 'F', 'minor', 4], ['12/8', 'E', 'major', 2], ['2/2', 'Eb', 'major', 4], ['3/4', 'Db', 'major', 4]].map(([metre, tonic, mode, voices], i) => settings({ language: 'romantic', metre, key: { tonic, mode }, seed: 20 + i, texture: { voices } }));
test('romantic textures keep the melody, stay below it, hold the bass low and use only notes of the harmony', () => {
  for (const ex of scenes) for (const f of romantic) {
    const out = figurate(ex, { kind: f.id }), name = `${ex.title} ${ex.metre} ${f.id}`;
    whole(out, name); assert.ok(parseMusicXml(toMusicXml(out)), name);
    const down = f.id === 'tune_below' ? 1 : 0; // there the left hand sings, an octave lower
    assert.deepEqual(out.notes.S.map((n) => [n.start, n.dur, n.pitch]), ex.notes.S.map((n) => [n.start, n.dur, n.pitch && { ...n.pitch, octave: n.pitch.octave - down }]), name);
    for (const v of ['A', 'T', 'B']) for (const n of sounding(out, v)) {
      const h = harmonyAt(ex, n.start), top = sounding(out, 'S').filter((s) => cmp(s.start, add(n.start, n.dur)) < 0 && cmp(add(s.start, s.dur), n.start) > 0);
      for (const p of [n.pitch, ...(n.with ?? [])]) assert.ok((n.role === 'passing' && ['double_grips', 'free_voices'].includes(f.id)) || [h.bass, ...h.tones].includes(pcDegree(h.key, p)), `${name} at ${toNumber(n.start)}: ${p.step}${p.alter}`);
      for (const s of top) assert.ok(down && v === 'A' ? Math.min(...all(n)) > midi(s.pitch) : Math.max(...all(n)) < midi(s.pitch), `${name} at ${toNumber(n.start)}: over the melody`);
      assert.ok(Math.min(...all(n)) >= (f.id === 'full_chords' || cmp(n.start, ex.harmonies.at(-1).start) >= 0 ? 28 : 33), name); // the last bass may lie deeper
      const a = all(n); assert.ok(Math.max(...a) - Math.min(...a) <= 14, `${name} at ${toNumber(n.start)}: a chord wider than the hand`);
    }
    // the lowest note at the start of every harmony is its bass; in a dance the bass stands on the strong beat only
    const bar = METRES[ex.metre].bar;
    for (const h of ex.harmonies.filter((x) => !x.held && (!dances.includes(f.id) || mod(x.start, bar)[0] === 0))) { const low = sounding(out, 'B').find((n) => eq(n.start, h.start)); assert.equal(pcDegree(h.key, low.pitch), h.bass, `${name}: bass of ${h.id}`); }
  }
});
test('wide textures reach over more than an octave and a half, close ones have a real leap from the bass', () => {
  const ex = scenes[0], leaps = (kind) => { const b = sounding(figurate(ex, { kind }), 'B').map((n) => midi(n.pitch)); return b.slice(1).filter((m, i) => Math.abs(m - b[i]) >= 8).length / b.length; };
  const wide = (kind) => ex.harmonies.some((h) => { const l = ['A', 'T', 'B'].flatMap((v) => sounding(figurate(ex, { kind }), v)).filter((n) => cmp(n.start, h.start) >= 0 && cmp(n.start, add(h.start, h.dur)) < 0).flatMap(all); return Math.max(...l) - Math.min(...l) >= 19; });
  for (const kind of ['nocturne', 'barcarolle', 'etude', 'octave_song']) assert.ok(wide(kind), kind);
  assert.ok(leaps('waltz_low') > 0.3); assert.ok(wide('waltz_low'));
});
test('a waltz has its bass on the strong beat and changes between root and fifth while the harmony lasts', () => {
  const chord = (id, bar, tones) => ({ id, start: [bar * 3, 1], dur: [3, 1], block: 0, key: { tonic: { step: 'C', alter: 0 }, mode: 'major' }, bass: '1', tones, held: bar > 0, figures: [] }), P = (step, octave) => ({ step, alter: 0, octave });
  const line = (v, p) => [0, 1, 2, 3].map((b) => ({ id: `${v}${b + 1}`, start: [b * 3, 1], dur: [3, 1], pitch: p, tieStart: false, tieStop: false, harmony: `h${b + 1}`, role: 'chord' }));
  const ex = { ...scenes[1], bars: 4, length: [12, 1], metre: '3/4', harmonies: [0, 1, 2, 3].map((b) => chord(`h${b + 1}`, b, ['3', '5'])), voices: [{ id: 'S', staff: 1 }, { id: 'B', staff: 2 }], notes: { S: line('S', P('E', 5)), B: line('B', P('C', 3)) } };
  const out = figurate(ex, { kind: 'waltz_low' }).notes.B, strong = out.filter((n) => mod(n.start, [3, 1])[0] === 0);
  assert.deepEqual(strong.map((n) => n.pitch.step), ['C', 'G', 'C', 'C']); assert.ok(strong.slice(0, -1).every((n) => !n.with)); assert.equal(midi(strong.at(-1).with[0]) - midi(strong.at(-1).pitch), 12, 'an octave at the end');
  assert.ok(out.filter((n) => mod(n.start, [3, 1])[0] !== 0 && cmp(n.start, [10, 1]) < 0).every((n) => n.with?.length >= 1 && midi(n.pitch) >= 47));
  assert.ok(eq(out.at(-1).dur, [2, 1]), 'the last chord comes to rest');
  const drone = figurate(ex, { kind: 'mazurka_low' }).notes.B[0]; assert.deepEqual([drone.pitch.step, drone.with.map((p) => p.step)], ['C', ['G']]);
});
test('the melody in octaves and in thirds and sixths; the return is the climax', () => {
  const ex = scenes[4], octaves = figurate(ex, { kind: 'octave_song' }).notes.S, duet = sounding(figurate(ex, { kind: 'duet' }), 'S');
  assert.ok(octaves.filter((n) => n.pitch).every((n) => Math.abs(midi(n.with[0]) - midi(n.pitch)) === 12 && n.with[0].step === n.pitch.step));
  assert.ok(duet.filter((n) => n.with).length > duet.length / 2); assert.ok(duet.every((n) => !n.with || (midi(n.pitch) - midi(n.with[0]) >= 3 && midi(n.pitch) - midi(n.with[0]) <= 9)));
  const form = generate({ language: 'romantic', bars: 24, seed: 4, metre: '4/4', form: { id: 'ternary', returns: 'same' } }).exercise, out = figurate(form, { kind: 'scenes' }), loud = loudReturn(form);
  whole(out, 'scenes'); assert.ok(sounding(out, 'S').every((n) => Boolean(n.with) === Boolean(loud && cmp(n.start, loud.start) >= 0 && cmp(n.start, loud.end) < 0)));
  assert.deepEqual(figurate(form, { kind: 'scenes' }).notes, out.notes);
  const at = (seed, genre = 'nocturne') => loudReturn({ ...form, settings: { ...form.settings, seed, genre } }), seeds = Array.from({ length: 300 }, (_, i) => i), share = seeds.filter((k) => at(k)).length / 300;
  assert.ok(share > 0.25 && share < 0.42, `loud returns: ${share}`); assert.ok(seeds.every((k) => !at(k, 'intermezzo')));
  const k = seeds.find((x) => at(x)), piece = figurate({ ...form, settings: { ...form.settings, seed: k, genre: 'nocturne' } }, { kind: 'scenes' }); whole(piece, 'loud'); assert.ok(parseMusicXml(toMusicXml(piece)));
  const { start, end } = at(k); assert.ok(sounding(piece, 'S').every((n) => Boolean(n.with) === (cmp(n.start, start) >= 0 && cmp(n.start, end) < 0)));
});
test('romantic textures sound the whole harmony, also a short one', () => {
  for (const f of romantic) {
    let asked = 0, whole = 0;
    for (const ex of scenes) { const out = figurate(ex, { kind: f.id }); for (const h of ex.harmonies.filter((x) => cmp(x.dur, [1, 1]) >= 0)) {
      const stop = add(h.start, h.dur), heard = new Set(out.voices.flatMap(({ id }) => sounding(out, id)).filter((n) => cmp(n.start, stop) < 0 && cmp(add(n.start, n.dur), h.start) > 0).flatMap((n) => all(n).map((m) => m % 12)));
      asked++; if ([h.bass, ...h.tones].every((d) => heard.has(midi({ ...degreePc(h.key, d), octave: 4 }) % 12))) whole++;
    } }
    if (dances.includes(f.id)) continue; // the bass alone may stand for a harmony of one beat
    assert.ok(whole / asked > 0.85, `${f.id}: ${whole} of ${asked}`);
  }
});
test('a dance keeps bass and chords apart when the harmony changes on every beat, and the chords follow it', () => {
  const key = { tonic: { step: 'C', alter: 0 }, mode: 'major' }, P = (step, octave) => ({ step, alter: 0, octave }), parts = [['1', ['3', '5'], 'C'], ['4', ['6', '1'], 'F'], ['5', ['7', '2'], 'G']];
  const harmonies = [0, 1, 2, 3, 4, 5].map((i) => ({ id: `h${i + 1}`, start: [i, 1], dur: [1, 1], block: 0, key, bass: parts[i % 3][0], tones: parts[i % 3][1], held: false, figures: [] }));
  const note = (v, i, pitch) => ({ id: `${v}${i + 1}`, start: [i, 1], dur: [1, 1], pitch, tieStart: false, tieStop: false, harmony: `h${i + 1}`, role: 'chord' });
  const ex = { ...scenes[1], bars: 2, length: [6, 1], metre: '3/4', harmonies, voices: [{ id: 'S', staff: 1 }, { id: 'B', staff: 2 }], notes: { S: harmonies.map((h, i) => note('S', i, P('G', 5))), B: harmonies.map((h, i) => note('B', i, P(parts[i % 3][2], 3))) } };
  for (const kind of ['waltz_low', 'mazurka_low']) {
    const b = figurate(ex, { kind }).notes.B; assert.equal(b.length, 6 - (b.at(-1).start[0] < 5 ? 1 : 0));
    for (const i of [1, 2, 4]) { const n = b.find((x) => x.start[0] === i), h = harmonies[i]; assert.ok(midi(n.pitch) >= 48 && n.with.length >= 1); assert.ok(all(n).some((m) => m % 12 === midi({ ...degreePc(key, h.bass), octave: 4 }) % 12), `${kind}: the chord names its root`); }
    assert.ok(midi(b[0].pitch) <= 48);
  }
});
test('no thirds in the depth; the march tolls low; inner notes keep to one hand for a phrase', () => {
  for (const ex of scenes) {
    for (const kind of ['soft_chords', ...dances]) for (const n of sounding(figurate(ex, { kind }), 'B')) { const a = all(n).sort((x, y) => x - y); assert.ok(a.length < 2 || a[0] >= 48 || a[1] - a[0] >= 7, `${ex.title} ${kind}: ${a}`); }
    if (['4/4', '2/2'].includes(ex.metre)) { const b = sounding(figurate(ex, { kind: 'march' }), 'B').filter((n) => mod(n.start, [2, 1])[0] === 0 && cmp(n.start, ex.harmonies.at(-1).start) <= 0 && cmp(harmonyAt(ex, n.start).dur, [2, 1]) >= 0); assert.ok(b.every((n) => midi(n.pitch) <= 45 && midi(n.pitch) >= (cmp(n.start, ex.harmonies.at(-1).start) < 0 ? 33 : 28)), `${ex.title} ${b.map((n) => `${toNumber(n.start)}:${midi(n.pitch)}`)}`); }
    for (const kind of ['inner_arpeggio', 'after_beat']) for (const p of ex.form?.phrases ?? []) { const out = figurate(ex, { kind }), used = ['A', 'T'].filter((v) => sounding(out, v).some((n) => cmp(n.start, p.start) >= 0 && cmp(n.start, p.end) < 0)); assert.ok(used.length < 2, `${ex.title} ${kind}`); }
  }
});
test('the etude runs in one hand and mostly in one direction through every beat', () => {
  for (const ex of scenes.filter((x) => ['4/4', '3/4', '2/2'].includes(x.metre))) {
    const out = figurate(ex, { kind: 'etude', pace: 'fast' }), beats = new Map(); let turns = 0;
    for (const v of ['A', 'T']) for (const n of sounding(out, v)) if (eq(n.dur, [1, 4])) { const b = Math.floor(toNumber(n.start)); beats.set(b, [...(beats.get(b) ?? []), { v, m: midi(n.pitch) }]); }
    for (const l of beats.values()) { assert.equal(new Set(l.map((n) => n.v)).size, 1, ex.title); const d = l.slice(1).map((n, i) => Math.sign(n.m - l[i].m)); if (new Set(d).size > 1) turns++; }
    assert.ok(turns / beats.size < 0.25, `${ex.title}: ${turns} of ${beats.size}`);
  }
});
/** Every tie leads to the next note of its voice, and both hold the same keys. */
function tied(ex, name) {
  for (const { id } of ex.voices) ex.notes[id].forEach((n, i, l) => {
    const next = l[i + 1];
    assert.equal(Boolean(n.tieStart), Boolean(next?.tieStop), `${name} ${id}: tie at ${toNumber(n.start)}`);
    if (n.tieStart) assert.deepEqual(all(n).sort(), all(next).sort(), `${name} ${id}: tie into other keys at ${toNumber(next.start)}`);
    assert.ok(i || !n.tieStop, `${name} ${id}: tie from nowhere`);
  });
}
test('ties hold where the texture changes and where the model bars end', () => {
  for (const id of ['2-4', '2-8']) for (const f of romantic) for (const model of [false, true]) {
    const out = figurate(buildPiece(id).exercise, { kind: f.id, model }), count = (type) => toMusicXml(out).split(`<tie type="${type}"/>`).length;
    tied(out, `${id} ${f.id} ${model}`); assert.equal(count('start'), count('stop'));
  }
  for (const ex of [...sources, ...scenes]) for (const f of romantic) for (const model of [false, true]) tied(figurate(ex, { kind: f.id, model }), `${ex.title} ${f.id} ${model}`);
});

// ---------------------------------------------------------------- against the literature
// Measured in Chopin (nocturnes op. 9, 27, 32; waltzes op. 18, 34, 64, 69; 56 mazurkas) and Grieg (19 lyric pieces in four), per bar, medians over pieces:
//   lowest note      nocturne F#2 (C#2 to G#2)   waltz B2 (G#2 to C#3)   mazurka Bb2   Grieg G2
//   top of the left  nocturne Eb4 (A3 to G#4)    waltz, beats 2 and 3: D4, above G4 7 %   mazurka C4, 3 %   Grieg B3 (D3 to F4)
//   keys struck that the other hand holds: 0 to 1 %   bass and chord in the bar: waltz 91 %, mazurka 84 %   dotted first beat: mazurka left 11 %, right 30 %
const SEEDS = [11, 12, 13, 14], played = new Map();
/** A genre as the app plays it: every key struck, [start in quarters, length, voice, midi, tied], and the bars. */
function pieces(genre, choice = genreFiguration(genre)) {
  const id = `${genre} ${JSON.stringify(choice)}`;
  if (!played.has(id)) played.set(id, SEEDS.map((seed) => {
    const ex = generate(genreSettings(genre, { seed })).exercise, out = figurate(ex, choice), bar = toNumber(METRES[ex.metre].bar), keys = [];
    for (const v of out.voices) for (const n of out.notes[v.id]) if (n.pitch) for (const m of all(n)) keys.push({ t: toNumber(n.start), d: toNumber(n.dur), v: v.id, m, tied: n.tieStop, bar: Math.floor(toNumber(n.start) / bar + 1e-9), at: toNumber(mod(n.start, METRES[ex.metre].bar)) });
    return { name: `${genre} ${seed}`, ex, out, keys, bars: Math.round(toNumber(ex.length) / bar), left: keys.filter((k) => k.v !== 'S' && !k.tied) };
  }));
  return played.get(id);
}
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1], share = (list, is) => list.filter(is).length / list.length, bars = (p) => Array.from({ length: p.bars }, (_, k) => k);
/** The moments struck by some voices in a bar. */
const moments = (keys, k) => new Set(keys.filter((x) => x.bar === k && !x.tied).map((x) => x.at));
const isDotted = (set) => set.has(0) && set.has(0.75) && !set.has(0.5), dotted = (p, voices) => share(bars(p), (k) => isDotted(moments(p.keys.filter((x) => voices(x.v)), k)));
/** The dominants in root position that lead to their tonic: [start, end, pitch class of the root] in quarters. */
const dominants = (p) => p.out.harmonies.slice(0, -1).flatMap((h, i) => { const pc = (x) => midi({ ...degreePc(x.key, x.bass), octave: 4 }) % 12, next = p.out.harmonies[i + 1]; return h.bass === '5' && (pc(next) - pc(h) + 12) % 12 === 5 ? [[toNumber(h.start), toNumber(next.start), pc(h)]] : []; });
/** Bass alone, then chords on the later beats, and nothing of the dotted step in the left hand. A dominant that enters on the second beat has its own bass there. */
const waltzBar = (p, k) => { const l = p.left.filter((x) => x.bar === k), n = (b) => l.filter((x) => x.at === b).length, fresh = dominants(p).some(([t]) => t === 3 * k + 1); return n(0) >= 1 && n(0) <= 2 && (fresh ? n(1) >= 1 && n(2) >= 2 : n(1) >= 2) && l.every((x) => [0, 1, 2].includes(x.at)); };
/** The last bar of a phrase may rest on the second beat: one in four at most. */
const pausing = (p) => { const rest = bars(p).filter((k) => !waltzBar(p, k)), calm = rest.filter((k) => { const l = p.left.filter((x) => x.bar === k); return p.ex.form.phrases.some((q) => toNumber(q.end) === 3 * (k + 1)) && l.some((x) => x.at === 0) && l.filter((x) => x.at === 1).length > 1 && !l.some((x) => x.at > 1); }); return calm.length <= p.bars / 4 ? calm : []; };
const strayed = (p) => bars(p).filter((k) => !waltzBar(p, k));

test('waltz: bass and two chords in every bar, the chords where Chopin has them', () => {
  const list = pieces('waltz'), chords = list.flatMap((p) => [1, 2].flatMap((b) => bars(p).map((k) => Math.max(...p.left.filter((x) => x.bar === k && x.at === b).map((x) => x.m))).filter(Number.isFinite)));
  assert.ok(middle(chords) >= 57 && middle(chords) <= 65, `top of the chords ${middle(chords)}`); assert.ok(share(chords, (m) => m > 67) <= 0.1);
  for (const p of list) assert.deepEqual(strayed(p).filter((k) => !pausing(p).includes(k)), [], `${p.name}: bars out of the rhythm`);
  const low = middle(list.flatMap((p) => bars(p).map((k) => Math.min(...p.keys.filter((x) => x.bar === k).map((x) => x.m))))); assert.ok(low >= 40 && low <= 50, `bass ${low}`);
});
test('mazurka: the left hand keeps bass and chords, the dotted first beat belongs to the melody', () => {
  const list = pieces('mazurka'), right = list.reduce((a, p) => a + dotted(p, (v) => v === 'S'), 0) / list.length;
  const late = (p) => new Set(p.out.figuration.closes.map((x) => toNumber(x.arrival)).filter((t) => t % 3).map((t) => Math.floor(t / 3))); // a close on the second beat, as in a third of Chopin's, has a bass on both beats
  for (const p of list) { assert.deepEqual(strayed(p).filter((k) => !late(p).has(k) && !pausing(p).includes(k)), [], `${p.name}: bars out of the rhythm`); assert.ok(dotted(p, (v) => v !== 'S') <= 0.11, p.name); assert.ok(p.out.figuration.patterns.includes('dotted_beat'), p.name); }
  assert.ok(right >= 0.18 && right <= 0.5, `dotted in the melody: ${right}`);
});
test('the tests above notice a waltz that is played like a mazurka, and one bar that falls out of the rhythm', () => {
  const [wrong] = pieces('waltz', { manner: 'own', patterns: ['r_mazurka'], amount: 'all' }), [right] = pieces('waltz');
  assert.ok(dotted(wrong, (v) => v !== 'S') > 0.4); assert.ok(strayed(wrong).length > 5);
  const one = { ...right, left: right.left.map((x) => (x.bar === 5 && x.at === 1 ? { ...x, at: 0 } : x)) }; assert.deepEqual(strayed(one), [5]);
});
test('nocturne and song: a low bass, the left hand below the melody, no chords under a solo melody', () => {
  for (const [genre, low, high] of [['nocturne', 48, 66], ['song', 46, 67]]) {
    const list = pieces(genre), lowest = middle(list.flatMap((p) => bars(p).map((k) => Math.min(...p.keys.filter((x) => x.bar === k).map((x) => x.m))))), top = middle(list.flatMap((p) => bars(p).map((k) => Math.max(...p.left.filter((x) => x.bar === k).map((x) => x.m)))));
    assert.ok(lowest <= low && lowest >= 33, `${genre}: lowest ${lowest}`); assert.ok(top <= high, `${genre}: top ${top}`);
    for (const p of list) for (const v of ['A', 'T']) for (const n of sounding(p.out, v)) assert.ok(cmp(n.start, p.ex.harmonies.at(-1).start) >= 0 || cmp(n.dur, METRES[p.ex.metre].bar) < 0, `${p.name}: ${v} holds a chord at ${toNumber(n.start)}`);
  }
});
test('no hand strikes a key that the other one holds, and nothing crosses the melody', () => {
  for (const genre of ['nocturne', 'song', 'waltz', 'mazurka']) for (const p of pieces(genre)) {
    const S = p.keys.filter((x) => x.v === 'S'), over = p.left.filter((x) => S.some((s) => s.t < x.t + x.d - 1e-6 && x.t < s.t + s.d - 1e-6 && s.m <= x.m));
    assert.deepEqual(over.map((x) => `${x.v} ${x.m} at ${x.t}`), [], p.name);
    whole(p.out, p.name); assert.ok(parseMusicXml(toMusicXml(p.out)), p.name);
  }
});
test('one texture to a section: it runs on through the closes, and a returning section has it again', () => {
  for (const genre of ['nocturne', 'song', 'waltz', 'mazurka']) for (const p of pieces(genre)) {
    const { form } = p.ex, of = (k) => { const s = form.sections[k]; return [...new Set(p.out.figuration.spans.filter((x) => x.voices.includes('B') && FIGURATION_BY_ID[x.pattern].group === 'romantic' && cmp(x.from, s.end) < 0 && cmp(x.to, s.start) > 0).map((x) => x.pattern))]; };
    form.sections.forEach((s, k) => { assert.equal(of(k).length, 1, `${p.name}, section ${k}: ${of(k)}`); const first = form.sections.findIndex((x) => x.letter[0] === s.letter[0]); assert.deepEqual(of(k), of(first), `${p.name}: section ${k}`); });
    const step = genre === 'waltz' || genre === 'mazurka' ? 3 : 4.5; let last = 0; // no hole in the left hand
    for (const k of [...p.left].sort((a, b) => a.t - b.t)) { assert.ok(k.t - last <= step, `${p.name}: silence at ${last}`); last = Math.max(last, k.t + k.d); }
  }
});
test('the return of a nocturne is no saw of neighbour notes, but the tune with one turn, one run and one late note at most', () => {
  let runs = 0, changed = 0;
  for (const p of pieces('nocturne')) for (const q of p.ex.form.phrases.filter((x) => x.like !== null)) {
    const S = p.keys.filter((x) => x.v === 'S' && !x.tied && x.t >= toNumber(q.start) && x.t < toNumber(q.end)).map((x) => ({ m: x.m, d: x.d }));
    for (let i = 0; i + 5 < S.length; i++) { const w = S.slice(i, i + 6), [a, b] = w; assert.ok(!(w.every((n) => n.d === a.d && n.d >= 0.5) && a.m !== b.m && w[2].m === a.m && w[3].m === a.m && w[4].m === b.m && w[5].m === a.m), `${p.name}: x y x x y x`); }
    const inside = p.out.figuration.spans.filter((s) => s.voices[0] === 'S' && cmp(s.from, q.start) >= 0 && cmp(s.to, q.end) <= 0), count = (id) => inside.filter((s) => s.pattern === id).length;
    assert.ok(count('turn_late') <= 2 && count('fioritura') <= 2, p.name); if (count('fioritura')) runs++; if (inside.length) changed++;
  }
  assert.ok(runs >= 2 && changed >= 3, `${runs} runs, ${changed} with a change`);
});
test('textures for the piano together with ornaments of every kind keep all rules', () => {
  const ornaments = kinds.filter((f) => f.group === 'ornament').map((f) => f.id);
  for (const ex of [scenes[0], scenes[1], scenes[3], ...sources]) for (const [i, f] of romantic.entries()) {
    const out = figurate(ex, { manner: i % 2 ? 'own' : 'chopin', patterns: [f.id, ...ornaments.filter((_, k) => k % 4 === i % 4), 'trill'], amount: ['few', 'some', 'all'][i % 3] }), name = `${ex.title} ${f.id}`;
    whole(out, name); assert.ok(parseMusicXml(toMusicXml(out)), name); tied(out, name);
    for (const v of out.voices.map((x) => x.id).filter((x) => x !== 'S')) for (const n of sounding(out, v)) for (const s of sounding(out, 'S')) if (cmp(s.start, add(n.start, n.dur)) < 0 && cmp(add(s.start, s.dur), n.start) > 0) assert.ok(f.id === 'tune_below' && v === 'A' ? Math.min(...all(n)) >= Math.max(...all(s)) : Math.min(...all(s)) >= Math.max(...all(n)), `${name}: ${v} over the melody at ${toNumber(n.start)}`);
  }
});
test('manners with textures for the piano keep to them; the old patterns stay where they were chosen', () => {
  for (const id of ['chopin', 'chopin_waltz', 'chopin_mazurka', 'mendelssohn']) assert.ok(mannerChoice(id).patterns.some((x) => FIGURATION_BY_ID[x].group === 'romantic') && !mannerChoice(id).patterns.some((x) => ['left', 'right', 'rhythm'].includes(FIGURATION_BY_ID[x].group)), id);
  const ex = pieces('waltz')[0].ex; assert.deepEqual(figurate(ex, { patterns: ['r_waltz'], amount: 'all' }).figuration.patterns, ['r_waltz']);
});
test('under the dominant before a full close the root is the lowest note', () => {
  let asked = 0; const wrong = [];
  for (const genre of ['waltz', 'mazurka', 'nocturne']) for (const p of pieces(genre)) for (const c of p.out.figuration.closes.filter((x) => x.kind === 'full')) {
    const v = dominants(p).find(([, stop]) => stop === toNumber(c.arrival)); if (!v) continue;
    const low = Math.min(...p.keys.filter((x) => x.t < v[1] && x.t + x.d > v[0]).map((x) => x.m)); asked++; if (low % 12 !== v[2]) wrong.push(`${p.name} at ${v[0]}: ${low}`);
  }
  assert.ok(asked > 25, `${asked} closes`); assert.ok(wrong.length <= asked * 0.03, wrong.join(', '));
});
test('the right hand reaches everything it plays; full closes end with a third', () => {
  for (const genre of ['nocturne', 'song', 'romance', 'barcarolle', 'fantasia', 'intermezzo']) for (const p of pieces(genre)) {
    const right = p.keys.filter((k) => p.out.voices.find((v) => v.id === k.v).staff === 1), wide = [];
    for (const t of new Set(right.map((k) => k.t))) { const on = right.filter((k) => k.t <= t && k.t + k.d > t).map((k) => k.m); if (Math.max(...on) - Math.min(...on) > 14) wide.push(`${t}: ${on}`); }
    assert.deepEqual(wide, [], p.name);
  }
  const bare = [], list = ['funeral_march', 'mazurka', 'waltz'].flatMap((g) => pieces(g)); let asked = 0;
  for (const p of list) for (const c of p.out.figuration.closes.filter((x) => x.kind === 'full')) {
    const t = toNumber(c.arrival), h = p.out.harmonies.find((x) => toNumber(x.start) === t); if (h?.bass !== '1' || !h.tones.some((d) => /3$/.test(d))) continue;
    const third = midi({ ...degreePc(h.key, h.tones.find((d) => /3$/.test(d))), octave: 4 }) % 12; asked++;
    if (!p.keys.some((k) => k.t < t + toNumber(h.dur) && k.t + k.d > t && k.m % 12 === third)) bare.push(`${p.name} at ${t}`);
  }
  assert.ok(asked > 20); assert.deepEqual(bare, []);
});
test('soft chords: the bass alone on the beat, the chord above C3 and away from the melody', () => {
  for (const ex of scenes) {
    const out = figurate(ex, { kind: 'soft_chords' }), S = sounding(ex, 'S'); assert.deepEqual([...sounding(out, 'A'), ...sounding(out, 'T')].filter((n) => cmp(n.start, ex.harmonies.at(-1).start) < 0), []);
    for (const h of ex.harmonies.slice(0, -1).filter((x) => cmp(x.dur, [1, 1]) >= 0)) assert.ok(!sounding(out, 'B').find((n) => eq(n.start, h.start)).with, ex.title);
    for (const n of sounding(out, 'B')) if (n.with && n.dur[0] / n.dur[1] === 0.5) for (const s of S.filter((x) => cmp(x.start, add(n.start, n.dur)) < 0 && cmp(add(x.start, x.dur), n.start) > 0)) assert.ok(Math.max(...all(n)) <= midi(s.pitch) - 2 && Math.max(...all(n)) <= 67, ex.title);
  }
});
