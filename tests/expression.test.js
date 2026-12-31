// Dramatic plans, codas, dominant pedals and marks of expression: romantic pieces only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, generateWithVoicings } from '../src/generate.js';
import { check } from '../src/check/index.js';
import { figurate } from '../src/figuration/index.js';
import { FORMS, dramaticPlans, parsePhrase, planOf } from '../src/shared/forms.js';
import { GENRES, genreSettings } from '../src/shared/genres.js';
import { METRES } from '../src/shared/constants.js';
import { MEANS, meansOf, relationOf, relationsFor } from '../src/shared/modulations.js';
import { linksBetween } from '../src/engine/library.js';
import { formCandidates } from '../src/engine/form-plan.js';
import { normaliseSettings } from '../src/shared/settings.js';
import { loudReturn } from '../src/shared/returns.js';
import { rng } from '../src/shared/random.js';
import { degreePc, midi, pcKey } from '../src/shared/pitch.js';
import { cmp, toNumber } from '../src/shared/fraction.js';
import { expressionFor, loudness, pacing } from '../src/shared/expression.js';
import { parseMusicXml, toMusicXml } from '../src/xml/index.js';
import { transposeExercise } from '../src/ui/transpose.js';
import { toMidi } from '../src/ui/midi.js';
import { attacks, sounding } from '../src/ui/timeline.js';
import { Player } from '../src/ui/player.js';

const key = (i, g) => { const mode = g.mode ?? (i % 2 ? 'major' : 'minor'); return { tonic: (mode === 'major' ? ['G', 'E', 'Bb'] : ['E', 'C', 'F'])[i % 3], mode }; };
const pieces = GENRES.filter((g) => g.language === 'romantic').map((g, i) => ({ id: g.id, ...generate(genreSettings(g.id, { key: key(i, g), seed: 2 + i })) }));
const song = generate(genreSettings('song', { key: { tonic: 'G', mode: 'major' }, seed: 1 })).exercise;

/** The accent of the high point: the one that stands on a new dynamic. */
const summit = (ex) => expressionFor(ex).accents.find((a) => a.kind === 'accent' && expressionFor(ex).dynamics.some((d) => cmp(d.at, a.at) === 0));

test('the keys a romantic way claims to reach are those its patterns reach', () => {
  const home = { major: { tonic: { step: 'D', alter: 0 }, mode: 'major' }, minor: { tonic: { step: 'E', alter: 0 }, mode: 'minor' } };
  for (const m of MEANS.filter((x) => x.languages.includes('romantic'))) for (const mode of ['major', 'minor']) {
    const got = relationsFor('romantic', mode).filter((r) => {
      const q = relationOf(mode, r), away = { tonic: degreePc(home[mode], q.degree), mode: q.mode };
return [[home[mode], away, 'mod_out'], [away, home[mode], 'mod_back']].some(([from, to, role]) => (m.when ?? role) === role && linksBetween(from, to, 'd', 'romantic').some((x) => x.means === m.id)); // there or back
    });
    assert.deepEqual(got.sort(), [...m.reach[mode]].sort(), `${m.id} from ${mode}`);
  }
});
test('richer plans keep the parts, the length and the opening tune', () => {
  let codas = 0;
  for (const f of FORMS.filter((x) => x.languages.includes('romantic') && x.plans)) for (const F of Object.keys(f.plans).map(Number)) {
    const plain = planOf({ id: f.id }, F), sum = (p) => p.flatMap(([, t]) => t.split(' ').map((x) => parsePhrase(x).bars)).reduce((a, b) => a + b, 0);
    for (const p of dramaticPlans({ id: f.id }, F)) {
      assert.deepEqual(p.map(([l]) => l), plain.map(([l]) => l)); assert.equal(sum(p), sum(plain), `${f.id} ${F}`);
      const motifs = (q) => q.at(-1)[1].split(' ').map((x) => parsePhrase(x).motif), first = parsePhrase(plain[0][1].split(' ')[0]).motif;
      if (motifs(plain).includes(first)) assert.ok(motifs(p).includes(first), `${f.id} ${F}: the opening does not come back`);
      if (p.at(-1)[1].endsWith('z4c')) codas++;
    }
    assert.equal(String(dramaticPlans({ id: f.id }, F).at(-1)), String(plain), 'the plain plan stays in reserve');
  }
  assert.ok(codas >= 6);
});
test('a dominant pedal leads home and a coda follows the last cadence', () => {
  let homeward = 0, codas = 0;
  for (const { id, exercise: ex, report } of pieces) {
    assert.equal(report.errors, 0, id);
    for (const b of ex.blocks) if (b.id === 'mod_back' && meansOf(b.variant) === 'retransition') {
      homeward++;
      const own = ex.harmonies.filter((h) => h.block === b.index).slice(-3);
      assert.deepEqual(own.map((h) => h.bass), ['5', '5', '5'], id); assert.ok(own.at(-1).tones.includes('4'), `${id}: no seventh`);
    }
    if (ex.form?.phrases.at(-1).close !== 'coda') continue;
    codas++;
    const at = ex.blocks.findIndex((b) => b.role === 'coda');
    assert.equal(ex.blocks[at - 1].role, 'closing', id); assert.ok(ex.blocks.slice(at).every((b) => b.role === 'coda'), id);
  }
  assert.ok(homeward >= 3 && codas >= 3, `${homeward} ${codas}`);
});
const plansOf = (id, mode, seed) => { const { settings } = normaliseSettings(genreSettings(id, { key: { tonic: 'E', mode }, seed })); return formCandidates(settings, settings.form, rng(seed, 'test')); };
test('minor: the relative major is the usual goal, the Neapolitan key a rare one', () => {
  const n = {};
  for (let seed = 1; seed <= 24; seed++) for (const k of new Set(plansOf('song', 'minor', seed)[0].plan.items.map((x) => x.relation))) n[k] = (n[k] ?? 0) + 1;
  assert.ok(n.III >= Math.max(n.VI ?? 0, n.maj ?? 0) && n.VI && n.maj && (n.fII ?? 0) <= 4, JSON.stringify(n));
});
test('the way home changes: over a held dominant in several shapes, or without one', () => {
  const kinds = new Set();
  let without = 0;
  for (let seed = 1; seed <= 24; seed++) for (const b of plansOf('song', seed % 2 ? 'major' : 'minor', seed)[0].plan.items) if (b.block === 'mod_back') {
    if (meansOf(b.variant) === 'retransition') kinds.add(b.variant.replace(/.*\//, '')); else without++;
  }
  assert.ok(kinds.size >= 3 && without >= 4, `${[...kinds]} ${without}`);
});
test('most waltzes end with a coda', () => {
  const codas = [1, 2, 3, 4, 5, 6].filter((seed) => generate(genreSettings('waltz', { key: { tonic: 'A', mode: seed % 2 ? 'major' : 'minor' }, seed })).exercise.blocks.at(-1).role === 'coda');
  assert.ok(codas.length >= 4, `only ${codas}`); // 30 of 40 when measured
});
test('a piece that is changed to minor gets the usual keys of minor', () => {
  const { settings } = normaliseSettings({ ...genreSettings('mazurka', { key: { tonic: 'E', mode: 'major' }, seed: 1 }), key: { tonic: 'E', mode: 'minor' } });
  assert.ok(settings.modulation.targets.includes('III') && !settings.modulation.targets.includes('v'), `${settings.modulation.targets}`);
});
test('the checker notices a coda that is none and a pedal that moves', () => {
  const ex = structuredClone(pieces.find((p) => p.exercise.form?.phrases.at(-1).close === 'coda').exercise);
  ex.blocks.at(-1).role = 'drill';
  assert.ok(check(ex).findings.some((f) => f.rule === 'form_sections' && f.severity === 'error'));
  const away = (b) => b.id === 'mod_out' && meansOf(b.variant) !== 'pivot', other = structuredClone(pieces.find((p) => p.exercise.blocks.some(away)).exercise), link = other.blocks.find(away);
  link.variant = link.variant.replace(/\/.*/, '/retransition_turn');
  assert.ok(check(other).findings.some((f) => f.rule === 'modulation_means' && f.severity === 'error'));
});
test('marks: sparse, in order, one high point on the notes that are there', () => {
  for (const { id, exercise: ex } of pieces) {
    const x = ex.expression, bars = ex.bars;
    assert.ok(x, id); assert.deepEqual(expressionFor(ex), x, `${id}: the same notes give the same marks`);
    assert.ok(['p', 'pp'].includes(x.dynamics[0].mark), id);
    assert.ok(x.words.length <= 6 && x.dynamics.length <= 2 + bars / 4 && x.accents.length <= 1 + bars / 3, id);
    assert.ok(x.dynamics.filter((d) => ['f', 'ff'].includes(d.mark)).length <= 1, `${id}: one climax`);
    assert.equal(new Set(x.words.map((w) => w.text)).size, x.words.length, `${id}: a word twice`);
    const peak = summit(ex), M = METRES[ex.metre], n = ex.notes.S.find((q) => peak && cmp(q.start, peak.at) === 0 && q.pitch);
    if (!peak) continue;
    assert.ok(n, id);
    if (ex.notes.S.some((q) => q.summit)) assert.ok(n.summit, `${id}: the melody marks another note`);
    else assert.ok(Math.abs((toNumber(n.start) / toNumber(M.beat)) % 1) < 1e-6 && (n.tieStart || cmp(n.dur, M.beat) >= 0), `${id}: ${n.id} is a trifle`);
    const at = toNumber(peak.at), up = x.hairpins.filter((h) => h.kind === 'cresc' && toNumber(h.to) <= at + 1e-6 && toNumber(h.from) >= at - 7 * toNumber(M.bar));
    assert.ok(up.some((h) => cmp(h.to, peak.at) === 0), `${id}: nothing leads to the high point`);
  }
});
test('the high point follows the melody; a leaning note is held', () => {
  const ex = structuredClone(song); for (const q of ex.notes.S) delete q.summit; // first a line without a marked note
  const beat = toNumber(METRES[ex.metre].beat), size = toNumber(ex.length), on = (n) => Math.abs((toNumber(n.start) / beat) % 1) < 1e-6;
  const named = (q) => { const h = ex.harmonies.find((x) => x.id === q.harmony); return [h.bass, ...h.tones].some((d) => pcKey(degreePc(h.key, d)) === pcKey(q.pitch)); }; // not a tone that the harmony leaves out
  const middle = ex.notes.S.filter((q) => q.pitch && !q.tieStop && !q.tieStart && q.role === 'chord' && named(q) && toNumber(q.start) > 0.5 * size && toNumber(q.start) < 0.8 * size);
  const n = middle.find((q) => on(q) && toNumber(q.dur) >= beat), small1 = middle.find((q) => q !== n && toNumber(q.dur) < beat);
  assert.ok(n && small1, 'the sample has no such notes');
  n.pitch = { ...n.pitch, octave: 6 };
  assert.deepEqual(summit(ex)?.at, n.start);
  small1.pitch = { ...small1.pitch, octave: 7 };
  assert.deepEqual(summit(ex)?.at, n.start, 'a short note is no high point, however high');
  small1.summit = true;
  assert.deepEqual(summit(ex)?.at, small1.start, 'what the melody marks as its summit counts, whatever its length');
  const h = (start, bass, tones) => ({ start, dur: [4, 1], key: ex.key, bass, tones, held: false, block: 0 });
  const small = { ...ex, bars: 2, length: [8, 1], form: undefined, blocks: [{ ...ex.blocks[0], role: 'opening' }], keys: [ex.keys[0]], harmonies: [h([0, 1], '1', ['3', '5']), h([4, 1], '5', ['7', '2'])],
    notes: { S: [['B', 0, 4], ['B', 4, 1], ['A', 5, 3]].map(([step, a, d], i) => ({ id: `S${i}`, start: [a, 1], dur: [d, 1], pitch: { step, alter: 0, octave: 4 } })) } };
  assert.deepEqual(expressionFor(small).accents, [{ at: [4, 1], kind: 'tenuto' }]);
});
test('quick and short pieces change their loudness by one step at a time', () => {
  const steps = ['pp', 'p', 'mf', 'f', 'ff'];
  for (const id of ['mazurka', 'waltz', 'impromptu']) for (const seed of [2, 3]) {
    const ex = generate(genreSettings(id, { key: { tonic: 'Bb', mode: 'major' }, seed })).exercise, D = ex.expression.dynamics.map((d) => steps.indexOf(d.mark));
    assert.ok(D.every((d, i) => d > 0 && d < 4 && (!i || Math.abs(d - D[i - 1]) < 2)), `${id} ${seed}: ${ex.expression.dynamics.map((d) => d.mark)}`);
  }
});
test('a loud return is the climax: f where the octaves begin, the high point before it stays below, down again before the coda', () => {
  let n = 0;
  for (const [id, seed] of [['song', 12], ['nocturne', 9], ['nocturne', 12], ['waltz', 9]]) {
    const ex = generate(genreSettings(id, { key: { tonic: 'A', mode: seed % 2 ? 'major' : 'minor' }, seed })).exercise, back = loudReturn(ex), x = ex.expression;
    if (!back) continue;
    n++;
    assert.equal(x.dynamics.find((d) => cmp(d.at, back.start) === 0)?.mark, 'f', `${id} ${seed}`);
    assert.ok(x.dynamics.every((d) => cmp(d.at, back.start) >= 0 || !['f', 'ff'].includes(d.mark)), `${id} ${seed}: loud before the return`);
    assert.ok(x.hairpins.some((h) => h.kind === 'cresc' && cmp(h.to, back.start) === 0), `${id} ${seed}: nothing leads there`);
    if (cmp(back.end, ex.length) < 0) assert.ok(['p', 'pp'].includes(x.dynamics.find((d) => cmp(d.at, back.end) === 0)?.mark), `${id} ${seed}: loud coda`);
  }
  assert.ok(n >= 3, `${n}`);
});
test('a mazurka leans on its second or third beat', () => {
  let n = 0;
  for (const seed of [1, 2, 3]) {
    const ex = generate(genreSettings('mazurka', { key: { tonic: 'Bb', mode: 'major' }, seed })).exercise, peak = summit(ex);
    for (const a of ex.expression.accents) if (a.kind === 'accent' && cmp(a.at, peak.at) !== 0) { n++; assert.ok([1, 2].includes(toNumber(a.at) % 3), `beat ${toNumber(a.at) % 3 + 1}`); }
  }
  assert.ok(n >= 6, `${n}`);
});
test('MusicXML carries the marks and gives them back; other languages have none', () => {
  for (const { id, exercise: ex } of pieces) for (const e of [ex, figurate(ex, { kind: 'lh_wave' }), transposeExercise(ex, { step: 'F', alter: 0 })]) {
    const { dynamics, hairpins, words } = parseMusicXml(toMusicXml(e)).expression;
    assert.deepEqual([dynamics, hairpins, words], [ex.expression.dynamics, ex.expression.hairpins, ex.expression.words], id);
  }
  assert.deepEqual(parseMusicXml(toMusicXml(song)).expression.accents, song.expression.accents);
  assert.equal(parseMusicXml(toMusicXml(song, { blockLabels: false, keyLabels: false })).words.length, 0, 'labels are told from marks');
  assert.ok(!toMusicXml(song, { realisation: 'none' }).includes('<dynamics>'), 'a bass alone has no marks');
  for (const language of ['baroque', 'renaissance', 'impressionist']) assert.ok(!('expression' in generate({ language, seed: 2 }).exercise), language);
});
test('other voicings have marks of their own line', () => {
  const { voicings } = generateWithVoicings(genreSettings('song', { key: { tonic: 'G', mode: 'major' }, seed: 1 }));
  for (const v of voicings) assert.deepEqual(v.exercise.expression, expressionFor(v.exercise));
});
test('a piece can be heard in other voicings, also with split chords, a return and a dominant ninth on the way home', () => {
  const seen = { ninth: 0, returns: 0 };
  for (const [id, tonic, seed] of [['nocturne', 'F', 7], ['song', 'A', 42], ['nocturne', 'F', 41], ['nocturne', 'A', 46], ['waltz', 'F', 41], ['mazurka', 'A', 42]]) {
    const { exercise: ex, voicings } = generateWithVoicings(genreSettings(id, { key: { tonic, mode: seed % 2 ? 'major' : 'minor' }, seed }));
    assert.ok(voicings.length, `${id} ${seed}`);
    if (ex.blocks.some((b) => /retransition_ninth/.test(b.variant))) seen.ninth++;
    if (ex.returns?.some((k) => k !== null)) seen.returns++;
  }
  assert.ok(seen.ninth && seen.returns, JSON.stringify(seen));
});
test('damaged marks are found', () => {
  const broken = (change) => { const ex = structuredClone(song); change(ex.expression, ex); return check(ex).findings.some((f) => f.rule === 'expression'); };
  assert.ok(!broken(() => {}));
  assert.ok(broken((x) => { x.hairpins[1].from = x.hairpins[0].from; })); assert.ok(broken((x) => { x.dynamics.shift(); }));
  assert.ok(broken((x) => { x.accents.push({ at: [1, 16], kind: 'tenuto' }); })); assert.ok(broken((x, ex) => { x.words[0].at = ex.length; }));
  assert.ok(broken((x, ex) => { ex.settings.language = 'baroque'; }));
});
test('loudness follows dynamics and hairpins, the pace gives way and comes back', () => {
  const loud = loudness(song.expression), top = song.expression.dynamics.find((d) => ['f', 'ff'].includes(d.mark)), at = toNumber(top.at);
  assert.ok(loud(at) > loud(0)); assert.ok(loud(at - 0.5) > loud(at - 5)); assert.equal(loudness(undefined)(3), 1);
  const pace = pacing(song.expression), size = toNumber(song.length);
  let last = -1;
  for (let q = 0; q <= size; q += 0.25) { const w = pace.to(q); assert.ok(w > last); last = w; assert.ok(Math.abs(pace.back(w) - q) < 1e-9, `${q}`); }
  assert.ok(pace.to(size) > size && pace.to(size) < size * 1.05);
});
test('the player slows down with the cursor in step, and keeps an even beat for a loop or the click', async () => {
  let clock = 0;
  const heard = [], audio = { start: async () => {}, now: () => clock, latency: () => 0, note: (m, t, d, v, share) => heard.push({ m, t, d, v, share }), click() {}, silence() {} };
  const run = async (set) => {
    heard.length = 0; clock = 0;
    const p = new Player({ audio }); p.load(song); p.countIn = false; set?.(p);
    const spq = p.spq, end = p.range()[1];
    await p.play(); clearInterval(p.timer);
    let back = 0;
    for (; p.state === 'playing' && clock < 400; clock += 0.05) { p.schedule(); if (p.state !== 'playing') break; const q = p.position(); assert.ok(q >= back - 1e-9); back = q; if (clock > 0.1 && q < end - 0.01) assert.ok(Math.abs(p.time(q) - clock) < 1e-6); }
    p.halt();
    return { time: clock, spq, notes: [...heard] };
  };
  const free = await run(), even = await run((p) => { p.metronome = true; }), steady = toNumber(song.length) * free.spq;
  assert.ok(free.time > steady + 0.3); assert.ok(Math.abs(even.time - steady) < 0.4);
  assert.ok(new Set(free.notes.map((n) => n.share.toFixed(2))).size > 4);
});
test('a MIDI file has the loudness and the tempo of the marks', () => {
  const { expression, ...plain } = song, count = (bytes) => { let n = 0; for (let i = 0; i < bytes.length - 2; i++) if (bytes[i] === 0xff && bytes[i + 1] === 0x51 && bytes[i + 2] === 3) n++; return n; };
  assert.equal(count(toMidi(plain)), 1); assert.equal(count(toMidi(song)), 1 + 5 * expression.slowing.length);
});
test('pedal: only where the texture asks for it, one per harmony; the accompaniment rings, the melody does not', () => {
  const plain = figurate(song, { kind: 'lh_wave' }), ex = { ...plain, figuration: { ...plain.figuration, pedal: true } };
  assert.ok(!toMusicXml(plain).includes('<pedal')); assert.deepEqual(sounding(plain), attacks(plain));
  const { pedal } = parseMusicXml(toMusicXml(ex));
  assert.deepEqual(pedal.map((p) => p.type), ['start', ...ex.harmonies.slice(1).map(() => 'change'), 'stop']);
  assert.deepEqual(pedal.map((p) => p.at), [...ex.harmonies.map((h) => h.start), ex.length]);
  const before = attacks(ex), after = sounding(ex), ends = ex.harmonies.map((h) => toNumber(h.start) + toNumber(h.dur));
  assert.ok(after.filter((a, i) => a.end > before[i].end).length > 20);
  after.forEach((a, i) => {
    if (a.voice === 'S') assert.equal(a.end, before[i].end);
    if (a.end > before[i].end) { assert.ok(!ends.some((e) => e > before[i].end + 1e-6 && e < a.end - 1e-6)); assert.ok(!after.some((b) => b.midi === a.midi && b.start > a.start && b.start < a.end - 1e-6)); }
  });
  const ups = (bytes) => bytes.filter((x, i) => (x & 0xf0) === 0xb0 && bytes[i + 1] === 64 && bytes[i + 2] === 127).length;
  assert.equal(ups([...toMidi(plain)]), 0); assert.ok(ups([...toMidi(ex)]) >= ex.harmonies.length);
});
test('a high romantic melody is moved up, not down a seventh, and stays within its range', () => {
  const at = (x) => x.notes.S.filter((n) => n.pitch).map((n) => midi(n.pitch)), rises = (x) => Math.max(...at(x)) > 79 && Math.max(...at(x)) < 85;
  const ex = [51, 52, 53, 54, 55, 56].map((seed) => generate(genreSettings('nocturne', { key: { tonic: 'F', mode: 'major' }, seed })).exercise).find(rises), up = transposeExercise(ex, { step: 'G', alter: 0 });
  assert.ok(Math.max(...at(ex)) + 2 > 81, 'the example no longer rises above the old limit'); assert.equal(at(up)[0] - at(ex)[0], 2);
  assert.deepEqual(check(up).findings.filter((f) => f.severity === 'error'), []);
});
