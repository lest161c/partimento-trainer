// The German of the interface: the translator, and that the stored texts cannot lose a number or a key.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { translator } from '../src/ui/lang/translate.js';
import { de } from '../src/ui/lang/de.js';
import { BLOCKS, hintOf, standaloneLabel } from '../src/shared/catalogue.js';
import { COMBINATIONS } from '../src/shared/combinations.js';
import { FORMS } from '../src/shared/forms.js';
import { GENRES } from '../src/shared/genres.js';
import { MEANS } from '../src/shared/modulations.js';
import { BACH } from '../src/library/bach.js';
import { FIGURATIONS } from '../src/figuration/index.js';
import { OCTAVES, PART_NAMES } from '../src/library/octaves.js';
import { BY_BACH, HIS_BASS, MELODY_IDS, buildMelody } from '../src/library/melody.js';
import { PUZZLES } from '../src/library/puzzles.js';

const say = translator(de);
test('every German text has the numbers and keys of the English one', () => {
  for (const [en, text] of Object.entries(de.words)) for (const hole of [/#/g, /\{k\}/g]) assert.equal((text.match(hole) ?? []).length, (en.match(hole) ?? []).length, en);
});
test('keys and note names follow German use', () => {
  assert.equal(say('B♭ major'), 'B-Dur'); assert.equal(say('B minor'), 'h-Moll'); assert.equal(say('F♯ minor'), 'fis-Moll'); assert.equal(say('E♭ major'), 'Es-Dur'); assert.equal(say('A♭ minor'), 'as-Moll');
  assert.equal(say('Exercise in B-flat major'), 'Übung in B-Dur'); assert.equal(de.note('B', ''), 'H'); assert.equal(de.note('B', '♭'), 'B');
});
test('lists, sentences and rules are put together from known parts', () => {
  assert.equal(say('12 bars of 3/4 in F♯ minor'), '12 Takte im 3/4-Takt in fis-Moll');
  assert.equal(say('Simple cadence, compound cadence and double cadence'), 'Cadenza semplice, Cadenza composta und Cadenza doppia');
  assert.equal(say('Loop To B♭ major: Gliding chords, B♭ major'), 'Schleife: Nach B-Dur: Gleitende Akkorde, B-Dur');
  assert.equal(say('period a a\''), 'Periode a a\'');
  assert.match(say('A major chord on 3, a third away from the key: only one note is held, and the light changes.'), /^Ein Durakkord auf 3/);
});
test('notes and chords inside a sentence get their German names, letters of a form do not', () => {
  assert.equal(say('The leading note G# does not rise to A in the alto, bar 13, beat 1.5'), 'Der Leitton Gis steigt nicht zu A (Alt), Takt 13, Schlag 1,5');
  assert.equal(say('Ab minor is written as G# minor'), 'as-Moll wird als gis-Moll geschrieben.');
  assert.equal(say('Tonnetz. Bm7 in B♭ minor. Sounding: B, E♭, A♭'), 'Tonnetz. Hm7 in b-Moll. Es klingen: H, Es, As');
  assert.equal(say('degree ♯7'), 'Stufe ♯7');
  assert.equal(say('32 bars of 3/4, song form A A B A'), '32 Takte im 3/4-Takt, Liedform A A B A');
  assert.deepEqual([['F', '♯'], ['C', '♭'], ['B', '♯'], ['B', '\u{1D12B}'], ['E', '\u{1D12B}'], ['F', '\u{1D12A}']].map((x) => de.note(...x)), ['Fis', 'Ces', 'His', 'Heses', 'Eses', 'Fisis']);
});
test('notices of the settings keep their lists together', () => {
  assert.equal(say('Related keys set to V, vi'), 'Verwandte Tonarten auf V, vi gesetzt.');
  assert.equal(say('"Sentence" needs 8, 12 or 16 bars; set to 16'), '„Satz“ braucht 8, 12 oder 16 Takte; eingestellt sind 16.');
  assert.equal(say('Set to suit "Siciliana": metre 12/8 and 3 voices. You can change this.'), 'Passend zu „Siciliana“ gesetzt: Taktart 12/8 und 3 Stimmen. Du kannst das ändern.');
});
test('what is not known stays as it is', () => { assert.equal(say('My own piece, no 7'), 'My own piece, no 7'); assert.equal(say(''), ''); });
test('nothing in the catalogues is left without German', () => {
  const missing = new Set(), look = (text) => { if (text) { const list = []; say(text, list); for (const m of list) missing.add(m); } };
  for (const b of BLOCKS) { look(b.label); look(b.hint); look(b.description); }
  for (const b of BLOCKS) for (const v of [null, ...(b.variants ?? [])]) { const name = standaloneLabel(b.id, v); look(name); look(name.split(/[ ,]/)[0]); look(hintOf(b.id, v)); }
  for (const o of OCTAVES) for (const x of [o.about, o.basis, o.play.how, o.play.major?.how, o.play.minor?.how, ...o.tell.map((y) => y[2])]) look(x);
  for (const x of [...Object.values(PART_NAMES), ...FIGURATIONS.flatMap((f) => [f.label, f.hint])]) look(x);
  for (const id of MELODY_IDS.slice(0, 8)) for (const h of buildMelody(id, 0).exercise.harmonies) look(h.note);
  for (const c of COMBINATIONS) { look(c.label); look(c.about); look(c.tip); look(c.more); }
  for (const x of [...FORMS, ...GENRES, ...MEANS]) { look(x.label); look(x.hint); }
  for (const p of PUZZLES) { look(`${p.by}: ${p.title}`); look(p.about); look(p.source); }
  for (const h of BACH) { look(`${h.title}, BWV ${h.bwv}`); look(`${h.title}, ${h.key.replace('b ', '♭ ').replace('#', '♯')}`); if (h.figures) look(buildMelody(`melody-${h.id}`, 3).exercise.piece.ours); }
  for (const text of [BY_BACH, HIS_BASS]) look(text);
  assert.deepEqual([...missing], []);
});
test('every message of the checker has German', () => {
  // The messages are read from the source, so a new one cannot be forgotten. What stands in ${} is filled with a likely word.
  const missing = [], folder = new URL('../src/check/rules/', import.meta.url);
  const fill = (t) => t.replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, (x) => (/ \? .*'([^']+)'\}$/.exec(x)?.[1] ?? (/^\$\{q\}/.test(x) ? 'fifth' : /key\.tonic/.test(x) ? 'G#' : /key\.mode/.test(x) ? 'minor' : /name\(/.test(x) ? 'G#' : /keyText/.test(x) ? 'Ab minor' : /d\.kind/.test(x) ? 'seventh' : /language\.label/.test(x) ? 'Romantic' : /label/.test(x) ? 'Romanesca' : /what/.test(x) ? 'Phrase 2' : '3')));
  for (const file of ['counterpoint', 'form', 'harmony', 'language', 'modulation', 'sections']) {
    const source = readFileSync(new URL(`${file}.js`, folder), 'utf8');
    for (const m of source.matchAll(/(?:say\(|(?:error|warning|info)'\) ?, |(?:error|warning|info)', |severity, |level, |\], )('(?:[^'\\]|\\.)+'|`[^`]+`)/g)) {
      const text = fill(m[1].slice(1, -1)); if (!/[a-z]{3} /.test(text) || /unknown pattern|\$\{|: 3$|shared chord is|may not be followed|The form is 3|closes with 3/.test(text)) continue;
      const left = []; say(`${text}, bar 4, beat 1`, left); if (left.length) missing.push(text);
    }
  }
  assert.deepEqual(missing, []);
});
