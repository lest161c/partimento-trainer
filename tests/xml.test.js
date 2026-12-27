import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { toMusicXml, parseMusicXml, romanOf } from '../src/xml/index.js';
import { parseXml } from '../src/xml/read.js';
import { smallExercise } from './helpers/small-exercise.js';
import { diminishTop } from '../src/realise/index.js';
import { degreePc, signatureAlter, STEPS } from '../src/shared/pitch.js';

const fixture = () => JSON.parse(fs.readFileSync(new URL('./fixtures/example-exercise.json', import.meta.url)));
const phrase = (first) => [{ ...first, role: 'opening' }, { block: 'cad_compound', variant: 'fourth', role: 'closing', elided: true, alt: 0 }];
const VOICE = { S: '1', A: '2', T: '3', B: '5' };
const samples = () => {
  const list = [['fixture', fixture()]];
  for (const metre of ['4/4', '2/2', '3/4', '6/8', '12/8']) for (const [tonic, mode, block] of [['Eb', 'major', { block: 'ro_down', variant: 'full' }], ['G#', 'minor', { block: 'ro_down', variant: 'full' }], ['F#', 'major', { block: 'seq_step56', variant: 'to8' }]]) {
    for (const voices of [2, 3, 4]) {
      const e = smallExercise(phrase(block), { tonic, mode, metre, voices });
      list.push([`${tonic} ${mode} ${metre} ${voices}`, e], [`${tonic} ${mode} ${metre} ${voices} divided`, diminishTop(e, { kind: 'florid' })]);
    }
  }
  return list;
};
const plain = (n) => ({ id: n.id, start: n.start, dur: n.dur, pitch: n.pitch, tieStart: n.tieStart, tieStop: n.tieStop });
const figured = (e) => e.harmonies.filter((h) => h.figures.length).map((h) => ({ start: h.start, dur: h.dur, figures: h.figures }));

test('notes, ties, ids and figures come back unchanged', () => {
  for (const [name, e] of samples()) {
    const p = parseMusicXml(toMusicXml(e));
    assert.equal(p.title, e.title); assert.equal(p.bars, e.bars); assert.equal(p.metre, e.metre);
    assert.equal(p.tempo, e.tempo.bpm * e.tempo.beat[0] / e.tempo.beat[1]);
    for (const v of e.voices) assert.deepEqual(p.notes[VOICE[v.id]].map(plain), e.notes[v.id].map(plain), `${name} ${v.id}`);
    assert.deepEqual(p.figures.map((f) => ({ ...f, figures: f.figures.map(({ number, accidental }) => ({ number, accidental })) })), figured(e), name);
  }
});

test('written accidentals give the right pitch to a reader who sees only the page', () => {
  for (const [name, e] of samples()) {
    const p = parseMusicXml(toMusicXml(e)), bar = { '4/4': 4, '2/2': 4, '3/4': 3, '6/8': 3, '12/8': 6 }[e.metre];
    const names = { sharp: 1, flat: -1, natural: 0, 'double-sharp': 2, 'flat-flat': -2 };
    for (const staff of [1, 2]) {
      const list = Object.values(p.notes).flat().filter((n) => n.pitch && n.staff === staff).sort((a, b) => a.start[0] / a.start[1] - b.start[0] / b.start[1]);
      const state = new Map(); let current = -1;
      for (const n of list) {
        const b = Math.floor(n.start[0] / n.start[1] / bar), id = n.pitch.step + n.pitch.octave;
        if (b !== current) { state.clear(); current = b; }
        if (n.tieStop) continue;
        if (n.accidental) state.set(id, names[n.accidental]);
        assert.equal(state.get(id) ?? signatureAlter(e.fifths, n.pitch.step), n.pitch.alter, `${name} ${n.id}`);
      }
    }
  }
});

test('views: bass alone, guide voice, no marks', () => {
  const e = fixture();
  const bass = parseMusicXml(toMusicXml(e, { realisation: 'none' }));
  assert.deepEqual(Object.keys(bass.notes), ['1']); assert.equal(bass.staves, 1);
  assert.equal(bass.notes[1].length, e.notes.B.length);
  assert.deepEqual(Object.keys(parseMusicXml(toMusicXml(e, { realisation: 'guide' })).notes), ['1', '5']);
  const bare = parseMusicXml(toMusicXml(e, { figures: 'none', degrees: false, blockLabels: false, keyLabels: false }));
  assert.equal(bare.figures.length + bare.lyrics.length + bare.words.length, 0);
  const sparse = parseMusicXml(toMusicXml(e, { figures: 'sparse' }));
  assert.ok(sparse.figures.length > 0 && sparse.figures.length < figured(e).length);
  assert.ok(!sparse.figures.some((f) => f.figures.length === 1 && f.figures[0].number === 6 && f.figures[0].accidental === null));
});

test('degrees, pivots, labels and Roman numerals stand at their places', () => {
  const p = parseMusicXml(toMusicXml(fixture()));
  assert.equal(p.lyrics.map((l) => l.text).join(' '), '1 7 1=4 5 1 4 3 2 5 1=5 1 4 5 1');
  assert.deepEqual(p.words.filter((w) => w.placement === 'above').map((w) => [w.text, w.start]), [['Prinner', [12, 1]], ['Compound cadence', [24, 1]]]);
  assert.deepEqual(p.words.filter((w) => w.placement === 'below').map((w) => w.text), ['C major', 'G major', 'C major']);
  assert.equal(parseMusicXml(toMusicXml(fixture(), { degreeStyle: 'roman' })).lyrics.map((l) => l.text).join(' '), 'I V IV V I IV I ii V V I ii V I');
  const c = { tonic: { step: 'C', alter: 0 }, mode: 'minor' };
  assert.equal(romanOf({ key: c, bass: '#7', tones: ['2', '4'] }), 'vii°');
  assert.equal(romanOf({ key: c, bass: '2', tones: ['4', '6'] }), 'ii°');
  assert.equal(romanOf({ key: c, bass: '4', tones: ['#7', '2', '5'] }), 'V');
  assert.equal(romanOf({ key: c, bass: '5', tones: ['1', '3'] }), 'i');
});

test('changing key signatures: every figure still means the same note', () => {
  const e = fixture(), p = parseMusicXml(toMusicXml(e, { keySignatures: 'local' }));
  assert.deepEqual(p.fifths, [{ bar: 1, fifths: 0 }, { bar: 2, fifths: 1 }, { bar: 6, fifths: 0 }]);
  const at = (bar) => p.fifths.filter((f) => f.bar <= bar).pop().fifths;
  for (const h of e.harmonies) {
    const f = p.figures.find((x) => String(x.start) === String(h.start)), bass = degreePc(h.key, h.bass), sig = at(Math.floor(h.start[0] / 4) + 1);
    for (const t of h.tones) {
      const pc = degreePc(h.key, t), n = ((STEPS.indexOf(pc.step) - STEPS.indexOf(bass.step) + 7) % 7) + 1;
      const written = f?.figures.find((x) => (x.number ?? 3) === n)?.accidental ?? null;
      if (n > 1 && !h.held) assert.equal(written ?? signatureAlter(sig, pc.step), pc.alter, `${h.id} ${t}`);
    }
  }
});

test('raised figures as slashes', () => {
  const e = smallExercise(phrase({ block: 'ro_down', variant: 'full' }));
  assert.ok(parseMusicXml(toMusicXml(e, { raised: 'slash' })).figures.some((f) => f.figures.some((x) => x.number === 6 && x.slash && x.accidental === null)));
  assert.match(toMusicXml(e, { extensions: true }), /<extend type="start"\/>/);
});

test('beams stay inside a beat and are closed', () => {
  for (const [name, e] of samples()) for (const list of Object.values(parseMusicXml(toMusicXml(e)).notes)) {
    let open = false;
    for (const n of list) {
      const b = n.beams[0];
      if (b === 'begin') { assert.ok(!open, name); open = true; } else if (b === 'continue') assert.ok(open, name); else if (b === 'end') { assert.ok(open, name); open = false; } else assert.ok(!open, `${name} ${n.id}`);
    }
    assert.ok(!open);
  }
});

test('text is escaped, output repeats, broken XML is refused', () => {
  const e = fixture(); e.title = 'A & B <"x">';
  assert.equal(parseMusicXml(toMusicXml(e)).title, 'A & B <"x">');
  assert.equal(toMusicXml(e), toMusicXml(e));
  assert.throws(() => parseXml('<a><b></a>')); assert.throws(() => parseXml('<a>&</a>'));
});

test('Verovio shows every note under its own id and every figure', async () => {
  const { default: createVerovioModule } = await import('verovio/wasm');
  const { VerovioToolkit } = await import('verovio/esm');
  const tk = new VerovioToolkit(await createVerovioModule());
  tk.setOptions({ pageWidth: 2000, adjustPageHeight: true, breaks: 'auto', scale: 40, header: 'none', footer: 'none' });
  for (const [name, e] of samples().filter((_, i) => i % 5 === 0)) {
    assert.ok(tk.loadData(toMusicXml(e)), name);
    let svg = '';
    for (let i = 1; i <= tk.getPageCount(); i++) svg += tk.renderToSVG(i);
    for (const v of e.voices) for (const n of e.notes[v.id]) if (n.pitch) assert.ok(svg.includes(`id="${n.id}"`), `${name} ${n.id}`);
    assert.equal((svg.match(/class="fb"/g) ?? []).length, figured(e).length, `${name} figures`);
  }
});

test('alto and tenor may share a stem for the screen; every note stays', () => {
  const ex = JSON.parse(fs.readFileSync(new URL('./fixtures/example-exercise.json', import.meta.url)));
  const plain = toMusicXml(ex), shared = toMusicXml(ex, { sharedStems: true }), ids = (t) => [...t.matchAll(/<note id="(\w+)"/g)].map((m) => m[1]).sort();
  assert.ok(!plain.includes('<chord/>')); assert.ok(shared.includes('<chord/>'));
  assert.deepEqual(ids(shared), ids(plain));
});

test('the sample exercises are what the program makes from their settings', async () => {
  const { SAMPLES, sample } = await import('../tools/make-samples.mjs');
  for (const s of SAMPLES) {
    const r = sample(s), read = (end) => fs.readFileSync(new URL(`../examples/${s.name}.${end}`, import.meta.url), 'utf8');
    assert.equal(r.report.errors, 0);
    assert.equal(read('musicxml'), r.xml, `${s.name}: run node tools/make-samples.mjs`); assert.equal(read('settings.json'), r.settings);
  }
});
