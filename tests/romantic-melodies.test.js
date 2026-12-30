// Famous romantic tunes: the melody stays as in the score, the suggestions keep the rules, the composer's bass and chords are those of the source.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROMANTIC } from '../src/library/romantic-melodies.js';
import { CHROMATIC, buildMelody, isRomantic, lineOf, versionsOf } from '../src/library/melody.js';
import { openById } from '../src/library/index.js';
import { check } from '../src/check/index.js';
import { METRES } from '../src/shared/constants.js';
import { midi, pcDegree, samePc } from '../src/shared/pitch.js';
import { toNumber } from '../src/shared/fraction.js';
import { toMusicXml } from '../src/xml/index.js';
import { parseMusicXml } from '../src/xml/read.js';

const id = (h) => `melody-${h.id}`, made = new Map(ROMANTIC.map((h) => { const { voicings, ...first } = openById(id(h)); return [h, [first, ...voicings]]; }));
const each = (fn) => { for (const [h, versions] of made) fn(h, versions); };
const suggestions = (versions) => versions.filter((v) => !v.exercise.piece.printed);
const length = (text) => text.split(' ').reduce((s, w) => s + Number(w.split(':').at(-1)), 0);
/** Sounding pitches with their length, ties joined. */
const tune = (list) => list.filter((n) => n.pitch).reduce((out, n) => { const d = n.dur[0] / n.dur[1]; if (n.tieStop) out.at(-1)[1] += d; else out.push([midi(n.pitch), d]); return out; }, []);
const pc = (t) => { const [, step, a = ''] = /^([A-G])(#+|b+)?/.exec(t); return { step, alter: a[0] === 'b' ? -a.length : a.length }; };

test('every tune names its composer, work and source, and its phrases fill it', () => {
  assert.ok(ROMANTIC.length >= 12);
  for (const h of ROMANTIC) {
    assert.ok(['Chopin', 'Mendelssohn', 'Schumann'].includes(h.by) && h.work && h.source, h.id); assert.ok(isRomantic(id(h)) && METRES[h.metre], h.id);
    for (const v of 'SATB') if (h[v]) assert.equal(length(h[v]), h.phrases.reduce((a, b) => a + b), `${h.id} ${v}`);
    if (h.own) assert.ok(length(h.own) + (h.up ?? 0) <= length(h.S) + 0.5 && length(h.own) + (h.up ?? 0) >= length(h.S) - 0.5, `${h.id}: the harmony is as long as the tune`);
  }
  for (const by of ['Chopin', 'Mendelssohn', 'Schumann']) assert.ok(ROMANTIC.filter((h) => h.by === by).length >= 5, by);
});
test('the melody is the same in every version, and the upbeat stays without a chord', () => {
  each((h, versions) => {
    const own = tune(lineOf(h, 'S').map((n, i, l) => ({ pitch: n.pitch, dur: [n.dur, 8], tieStop: Boolean(i && l[i - 1].tie) })));
    for (const v of versions) { assert.deepEqual(tune(v.exercise.notes.S), own, `${h.id} ${v.label}`); assert.equal(toNumber(v.exercise.harmonies[0].start), h.up ? toNumber(METRES[h.metre].bar) : 0, h.id); }
  });
});
test('no suggestion breaks a rule of voice leading; only the given melody may leave the range of a choir', () => {
  each((h, versions) => {
    for (const v of suggestions(versions)) {
      assert.equal(v.forced, 0, `${h.id} ${v.label}`);
      const bad = check(v.exercise).findings.filter((f) => f.severity === 'error' && ['structure', 'parallel_fifths', 'parallel_octaves', 'voice_crossing', 'crossing', 'range', 'figures'].includes(f.rule) && !(f.rule === 'range' && f.voices.join() === 'S'));
      assert.deepEqual(bad.map((f) => f.message), [], `${h.id} ${v.label}`);
      const H = v.exercise.harmonies;
      assert.equal(H.at(-1).bass, '1', h.id); assert.match(H.at(-2).note, /^V|^vii°/, `${h.id} ${v.label} closes with a dominant`);
    }
  });
});
test('at least three suggestions, each grade with chords of its own kind', () => {
  each((h, versions) => {
    assert.ok(suggestions(versions).length >= 3, h.id); assert.equal(versions[0].label, 'With sevenths');
    const notes = (grade) => buildMelody(id(h), grade).exercise.harmonies.map((x) => x.note);
    assert.ok(notes(2).some((n) => / of /.test(n)), `${h.id}: an applied dominant`);
    assert.ok(notes(CHROMATIC).some((n) => /^(iv6?\.|iiø|vii°(7|6\/5|4\/3)|Neapolitan|German)/.test(n)), `${h.id}: a borrowed or altered chord`);
  });
});
test('the simplest grade has sevenths and applied dominants only where the melody sings their special note', () => {
  for (const h of ROMANTIC) for (const x of [buildMelody(id(h), 0).exercise]) for (const c of x.harmonies) {
    const name = c.note.split('.')[0];
    if (!/^[iv]+[°]?(7|6\/5|4\/3|4\/2)|^V(7|6\/5|4\/3|4\/2)| of /.test(name)) continue;
    const from = toNumber(c.start), to = from + toNumber(c.dur), sung = x.notes.S.filter((n) => n.pitch && toNumber(n.start) < to && toNumber(n.start) + toNumber(n.dur) > from).map((n) => pcDegree(x.key, n.pitch));
    const seventh = / of /.test(name) ? sung.some((d) => /[#b]/.test(d)) || c.tones.length > 3 : sung.includes('4');
    assert.ok(seventh, `${h.id} ${c.note}`);
  }
});
test('the composer\'s own harmony has the bass and every chord note that the data names', () => {
  each((h, versions) => {
    const own = versions.find((v) => v.exercise.piece.own); assert.equal(Boolean(own), Boolean(h.own), h.id);
    if (!own) return;
    assert.equal(own.label, `${h.by}'s own`);
    const x = own.exercise, words = h.own.split(' '); assert.equal(x.harmonies.length, words.length);
    words.forEach((w, i) => {
      const [bass, rest] = w.split('/'), at = toNumber(x.harmonies[i].start), low = x.notes.B.find((n) => n.pitch && toNumber(n.start) <= at && toNumber(n.start) + toNumber(n.dur) > at);
      assert.ok(samePc(low.pitch, pc(bass)) && low.pitch.octave === Number(/\d/.exec(bass)[0]), `${h.id} ${w}`);
      const end = at + toNumber(x.harmonies[i].dur), sounding = 'SATB'.split('').flatMap((v) => x.notes[v].filter((n) => n.pitch && toNumber(n.start) < end && toNumber(n.start) + toNumber(n.dur) > at).map((n) => n.pitch));
      const missing = rest.split(':')[0].split('.').filter((t) => !sounding.some((p) => samePc(p, pc(t))));
      assert.ok(missing.length <= Math.max(0, rest.split('.').length - 2), `${h.id} ${w} lacks ${missing}`); // four notes over a bass may lose one between two inner voices
    });
  });
});
test('a tune without a setting in its source offers suggestions only', () => {
  const bare = ROMANTIC.filter((h) => !h.own && !h.B); assert.ok(bare.length);
  for (const h of bare) { assert.deepEqual(versionsOf(id(h)).map((v) => v.grade), [1, 0, 2, CHROMATIC]); assert.ok(made.get(h).every((v) => !v.exercise.piece.printed)); }
});
test('every version can be written as MusicXML', () => {
  each((h, versions) => { for (const v of versions) parseMusicXml(toMusicXml(v.exercise, { realisation: 'full', figures: 'full' })); });
});
test('the highest note has a dominant of its own; no chord rubs against a chromatic note; no step back under a held note', () => {
  const at = (id, grade, beat) => buildMelody(`melody-${id}`, grade).exercise.harmonies.findLast((h) => h.start[0] / h.start[1] <= beat);
  const top = at('op28-7', 2, 36); assert.ok(top.bass === '6' && top.tones.includes('#1'), 'F sharp seventh under the high C sharp');
  const rub = at('op28-7', 4, 15); assert.ok(![rub.bass, ...rub.tones].includes('1'), 'A natural under A sharp');
  assert.deepEqual([36, 37.5, 39].map((b) => at('op34-2', 1, b).bass), ['5', '5', '5']);
});
