// Faults found by a musician's review, each with the rule that now prevents it. Measured over whole exercises, not over single functions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../src/generate.js';
import { STYLES, formFor } from '../../src/shared/constants.js';
import { frameBarsOf } from '../../src/shared/settings.js';
import { dia, midi, degreePc, pcKey } from '../../src/shared/pitch.js';
import { randomSettings } from './verify.js';

const num = (f) => f[0] / f[1];
const pick = (...ids) => ids.map((id) => ({ id, weight: 2 }));
const make = (x) => generate(x).exercise;
const at = (x, v, t) => x.notes[v].find((n) => num(n.start) <= t + 1e-9 && num(n.start) + num(n.dur) > t + 1e-9);
const frames = (x) => frameBarsOf(x.settings);
const CASES = Array.from({ length: 40 }, (_, i) => make(randomSettings(500 + i)));

test('a figure names every note that a player needs', () => {
  for (const x of CASES) for (const h of x.harmonies) {
    if (!h.held || !h.figures.length) continue;
    const bass = degreePc(h.key, h.bass), over = h.tones.map((d) => ((dia({ ...degreePc(h.key, d), octave: 6 }) - dia({ ...bass, octave: 0 })) % 7) + 1);
    const written = h.figures.map((f) => f.number);
    // over a held bass the chord may not be read as another one: 7 alone would mean 7 5 3
    if (written.length === 1 && written[0] === 7) assert.ok(!over.includes(4) && !over.includes(2) && !over.includes(6), `${h.id} 7 stands for ${over}`);
    if (written.join() === '6,4') assert.ok(!over.includes(3) && !over.includes(2), `${h.id} 6 4 stands for ${over}`);
  }
});

test('related keys last at least four bars and hold a drill', () => {
  const wrong = [];
  for (let seed = 1; seed <= 20; seed++) for (const bars of [16, 24]) {
    const x = make({ bars, seed, style: 'galant', difficulty: 3, blocks: pick('ro_up', 'cad_compound', 'seq_fifths'), modulation: { enabled: true, targets: ['V', 'vi', 'IV'], count: 'auto' } });
    const bar = num(x.length) / frames(x), away = x.keys.filter((k) => k.relation !== 'I'), limit = formFor(frames(x)).foreignKeys[1];
    assert.ok(away.length <= limit);
    for (const k of away) {
      if ((num(k.end) - num(k.start)) / bar < 4) wrong.push(`${seed} ${bars} ${k.relation} short`);
      if (!x.blocks.some((b) => b.drilled && b.role !== 'confirm' && b.relation === k.relation)) wrong.push(`${seed} ${bars} ${k.relation} without drill`);
    }
    if (away.length && num(x.keys[0].end) / bar < 4) wrong.push(`${seed} ${bars} home short`);
  }
  assert.deepEqual(wrong, []);
});

test('the rule of the octave is heard whole, halves carry names of their own', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const x = make({ seed, blocks: pick('ro_up', 'ro_down', 'cad_compound') });
    for (const id of ['ro_up', 'ro_down']) {
      const list = x.blocks.filter((b) => b.id === id);
      assert.ok(/^(full|broad)$/.test(list[0].variant), `seed ${seed}: ${id} begins with ${list[0].variant}`);
      for (const b of list) assert.equal(/ octave$/.test(b.label), /^(full|broad)$/.test(b.variant), b.label);
    }
  }
});

test('chosen closings close, chosen codas follow, a Prinner answers the opening', () => {
  for (let seed = 1; seed <= 8; seed++) {
    assert.equal(make({ seed, blocks: pick('cad_double', 'ro_up') }).blocks.at(-1).id, 'cad_double');
    const q = make({ seed, style: 'galant', blocks: pick('sch_quiescenza', 'sch_do_re_mi') });
    assert.deepEqual([q.blocks.at(-1).role, q.blocks.at(-1).id], ['coda', 'sch_quiescenza']);
    const p = make({ seed, style: 'galant', bars: 16, blocks: pick('sch_romanesca', 'sch_prinner', 'sch_fonte') });
    assert.deepEqual(p.blocks.slice(0, 2).map((b) => b.id), ['sch_romanesca', 'sch_prinner']);
  }
});

test('no piece opens with a cadence that disappoints', () => {
  for (const id of ['cad_evaded', 'cad_deceptive', 'seq_chromatic']) for (let seed = 1; seed <= 4; seed++) assert.notEqual(make({ seed, difficulty: 4, blocks: pick(id, 'cad_simple') }).blocks[0].id, id);
});

test('styles open in their own way', () => {
  const first = (style, difficulty) => { const x = make({ seed: 3, style, difficulty, metre: STYLES[style].metres[0], bars: 16, texture: { voices: 3 }, blocks: pick('seq_fifths', 'cad_compound') }); return x.harmonies.slice(0, 6).map((h) => h.bass + h.figures.map((f) => f.number)).join(' '); };
  for (const difficulty of [2, 4]) assert.ok(new Set(Object.keys(STYLES).map((s) => first(s, difficulty))).size >= 5);
});

test('siciliana keeps its dotted figure, toccata its running bass', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = make({ seed, style: 'siciliana', metre: '12/8', bars: 12, difficulty: 2, blocks: pick('cad_phrygian', 'ro_down'), key: { tonic: 'G', mode: 'minor' } });
    const dotted = new Set();
    for (const v of ['S', 'B']) for (const n of s.notes[v]) if (num(n.dur) === 0.75) dotted.add(Math.floor(num(n.start) / 6));
    assert.ok(dotted.size >= 6, `${dotted.size} of 12 bars`);
    const t = make({ seed, style: 'toccata', bars: 16, difficulty: 2, blocks: pick('ped_tonic', 'ro_down', 'cad_compound') });
    assert.ok(t.notes.B.filter((n) => num(n.dur) <= 0.5).length >= 32);
  }
});

test('suspensions stand on the first beat of a bar in three', () => {
  for (const id of ['sus_43', 'sus_76', 'sus_98', 'sus_23']) for (let seed = 1; seed <= 4; seed++) {
    const { exercise, report } = generate({ seed, metre: '3/4', bars: 16, style: 'chorale', difficulty: 2, blocks: pick(id) });
    assert.ok(exercise.blocks.some((b) => b.id === id));
    assert.deepEqual(report.findings.filter((f) => f.rule === 'weak_dissonance' && exercise.blocks[f.block].id === id).map((f) => f.message), [], `${id} ${seed}`);
  }
});

test('ornaments reach the goal of a cadence by step and never run in sixteenths in the lowest register', () => {
  for (const x of CASES) for (const n of x.notes.B) if (n.pitch && num(n.dur) < 0.5) assert.ok(midi(n.pitch) >= 41, n.id);
  for (let seed = 1; seed <= 12; seed++) {
    const x = make({ seed, style: 'galant', upperDiminution: 'florid', difficulty: 4, bars: 16, blocks: pick('cad_simple', 'cad_compound') });
    const closing = x.blocks.findLast((b) => b.role === 'closing'), H = x.harmonies.filter((h) => num(h.start) < num(closing.end)), goal = num(H.at(-1).start);
    assert.equal(pcKey(at(x, 'S', goal).pitch), pcKey(x.key.tonic));
    assert.ok(Math.abs(dia(at(x, 'S', goal).pitch) - dia(at(x, 'S', goal - 0.01).pitch)) <= 1, `seed ${seed}`);
  }
});

test('falling fifths repeat their model in the top voice', () => {
  for (const mode of ['major', 'minor']) for (const voices of [3, 4]) for (let seed = 1; seed <= 5; seed++) {
    const { report } = generate({ seed, key: { tonic: 'G', mode }, texture: { voices }, blocks: pick('seq_fifths', 'cad_compound') });
    assert.deepEqual(report.findings.filter((f) => f.rule === 'sequence_model').map((f) => f.message), [], `${mode} ${voices} ${seed}`);
  }
});

test('from twelve bars on the top voice moves within more than a fifth', () => {
  const long = CASES.filter((x) => frames(x) >= 12), flat = long.filter((x) => { const m = x.notes.S.filter((n) => n.pitch).map((n) => midi(n.pitch)); return Math.max(...m) - Math.min(...m) < 8; });
  assert.ok(flat.length <= long.length * 0.05, `${flat.length} of ${long.length}`);
});
