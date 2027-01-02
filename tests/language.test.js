// The German of the interface: the translator, and that the stored texts cannot lose a number or a key.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { translator, untouched } from '../src/ui/lang/translate.js';
import { de } from '../src/ui/lang/de.js';
import { BLOCKS, GROUPS, hintOf, standaloneLabel } from '../src/shared/catalogue.js';
import { COMBINATIONS } from '../src/shared/combinations.js';
import { FORMS } from '../src/shared/forms.js';
import { GENRES } from '../src/shared/genres.js';
import { MEANS } from '../src/shared/modulations.js';
import { FIGURATIONS, FIGURATION_BY_ID, FIGURATION_GROUPS, MANNERS } from '../src/figuration/index.js';
import { figurationLine, figurationName, paintedLine } from '../src/ui/figure-menu.js';
import { BACH } from '../src/library/bach.js';
import { OCTAVES, PART_NAMES } from '../src/library/octaves.js';
import { BY_BACH, HIS_BASS, MELODY_IDS, buildMelody, versionsOf } from '../src/library/melody.js';
import { ROMANTIC } from '../src/library/romantic-melodies.js';
import { LANGUAGES } from '../src/shared/languages.js';
import { CHURCH_MODES, MANNERS as MOTET_MANNERS, choraleText } from '../src/shared/motet.js';
import { CHORALES } from '../src/shared/chorales.js';
import { normaliseSettings } from '../src/shared/settings.js';
import { motetHint, motetLine } from '../src/ui/motet.js';
import { blockTitle } from '../src/ui/form-map.js';
import { generate } from '../src/generate.js';
import { genreSettings } from '../src/shared/genres.js';
import { toMusicXml } from '../src/xml/index.js';
import { PIECES } from '../src/library/build.js';
import { openById } from '../src/library/index.js';
import { outlineText, rowsOf } from '../src/ui/analysis.js';
import { blockHint, indexExercise } from '../src/ui/position.js';
import { PUZZLES } from '../src/library/puzzles.js';
import { DETAILS, PARTS, sonataLine } from '../src/shared/sonata.js';
import { NOTICE_EXAMPLES, noticeText } from '../src/import/index.js';
import { statusOf } from '../src/ui/section-status.js';
import { DEFAULT_SETTINGS } from '../src/shared/constants.js';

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
test('what the page says about an imported file has German', () => {
  const missing = new Set(), look = (text) => { const left = [], out = say(text, left); for (const m of left) if (m !== 'Horn in F') missing.add(m); return out; }; // the name of a part is the file's own word
  for (const n of NOTICE_EXAMPLES) assert.doesNotMatch(look(noticeText(n)), /\b(?:the|is|are|bar|bars|file|with)\b/, n.code);
  for (const n of NOTICE_EXAMPLES.filter((x) => x.bar)) look(noticeText({ ...n, bar: '12a' })); // bars can have such names
  for (const text of ['Figures as printed.', 'Figures read from the other parts, a suggestion.', 'Figures by the rule of the octave, a suggestion.', 'The original parts', 'The original parts, not checked', 'The score could not be drawn. You can import it all the same.', 'These bars cannot be turned into an exercise. Choose others.', 'None of these files could be turned into an exercise.',
    'The browser did not keep them: its storage is full or switched off. Import fewer files at once, or remove pieces from your shelf.', 'This file could not be opened. If it is a folder, drop the files that are in it.', 'Importing 3 of 12', 'Import 12 pieces', 'Your corrections would be lost.', 'Really discard?', 'Drop the scores here to import them', 'MusicXML: .musicxml, .xml or .mxl. A saved shelf (.json) is added to your shelf.',
    'One piece has no composer yet. Enter a name, or press "Unknown".', '2 pieces have no composer yet. Enter a name, or press "Unknown".', 'An imported piece cannot travel in a link. Save the shelf to a file instead, or export MusicXML.', 'This piece is no longer on your shelf.', 'The piece was moved.', 'Bars 12a to 20: 12/16, not possible here', 'Bar 3, F♯: figure 6 ♯4, corrected', 'Bar 3, F♯: no chord of its own', 'F♯ minor, as found', 'The next piece in the same folder (N)', 'These files are read when the import is finished.', 'About the rest of the file', 'For example 6, 6/5, 7/# or 4/2. Two figures one after the other: 7 6 or 4 3. Leave it empty for a plain triad.']) look(text);
  assert.deepEqual([...missing], []);
  assert.equal(say('32 bars of 4/4, from bar 33 of the score. Figures read from the other parts. Upper voices: suggestion'), '32 Takte im 4/4-Takt, ab Takt 33 der Partitur. Bezifferung aus den anderen Stimmen gelesen. Oberstimmen: Vorschlag');
  assert.equal(say('Bar 3, B♭: figure 6 5, corrected'), 'Takt 3, B: Ziffer 6 5, korrigiert'); assert.equal(say('Figure in bar 3, B'), 'Ziffer in Takt 3, H');
});
test("the reader's own titles are not translated inside a sentence", () => {
  const t = untouched('Polonaise in E-flat major, 2 bars'), left = [];
  assert.equal(say(`"${t}" was removed.`, left), `„${t}“ wurde entfernt.`); assert.equal(say(`"${t}" is on your shelf in the Library.`), `„${t}“ steht in deinem Regal in der Bibliothek.`);
  assert.equal(say(`${t}, G minor, 32 bars of 4/4`, left), `${t}, g-Moll, 32 Takte im 4/4-Takt`); assert.equal(say(`Score, ${untouched('Key of the Folder in G major')}, 4 bars`), `Noten, ${untouched('Key of the Folder in G major')}, 4 Takte`);
  assert.deepEqual(left, []); assert.equal(say('\u2068 open'), ' open');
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
  for (const f of FIGURATIONS) { look(f.label); look(f.hint); look(`${f.label}: ${f.hint}`); }
  for (const [, label] of FIGURATION_GROUPS) look(label);
  for (const m of MANNERS) { look(m.label); look(m.hint); look(m.source); look(`${m.hint.replace(/\.$/, '')}. Source: ${m.source}`); }
  for (const h of BACH) { look(`${h.title}, BWV ${h.bwv}`); look(`${h.title}, ${h.key.replace('b ', '♭ ').replace('#', '♯')}`); if (h.figures) look(buildMelody(`melody-${h.id}`, 3).exercise.piece.ours); }
  for (const text of [BY_BACH, HIS_BASS]) look(text);
  assert.deepEqual([...missing], []);
});
test('the texts about the figurations that are put together at run time are German', () => {
  const missing = new Set(), german = (text) => { const list = []; const out = say(text, list); for (const m of list) missing.add(m); return out.replaceAll('\u00ad', ''); }; // long names carry soft hyphens for narrow screens
  const many = FIGURATIONS.slice(1).map((f) => f.id), choice = (manner, patterns, amount = 'some') => ({ manner, patterns, amount });
  assert.equal(german(figurationLine(choice('chopin', many.slice(0, 6)))), 'Chopin: Nocturne (6 Figuren), eingestreut.');
  assert.equal(german(figurationLine(choice('bach_prelude', ['prelude'], 'all'))), 'J. S. Bach: Präludium (1 Figur), überall, wo es passt.');
  assert.equal(german(figurationLine(choice('own', ['alberti', 'trill'], 'cadence'))), 'Albertibass und Triller, nur an Kadenzen.');
  assert.equal(german(figurationLine(choice('own', ['alberti', 'trill', 'turn', 'slide', 'mordent'], 'few'))), 'Albertibass, Triller, Doppelschlag und 2 weitere, an wenigen Stellen.');
  assert.equal(german(figurationLine(choice('own', []))), 'Schlichte Akkorde, wie komponiert.');
  assert.equal(german(`${figurationLine(choice('chopin', many.slice(0, 6)))} Single figures are chosen on the practice page, under "Figuration".`), 'Chopin: Nocturne (6 Figuren), eingestreut. Einzelne Figuren wählst du auf der Übeseite unter „Figuration“.');
  assert.equal(german(figurationName(choice('own', many.slice(0, 3)))), '3 Figurationen');
  assert.equal(german(`${paintedLine(choice('galant', many), null)}. 16 bars of 3/4.`), 'Quantz und C. P. E. Bach: galant: hier ist kein Platz dafür. 16 Takte im 3/4-Takt.');
  assert.equal(german(`${paintedLine(choice('chopin', many), { patterns: ['nocturne', 'trill', 'turn_late', 'grace', 'fioritura'] })}. 16 bars of 3/4.`), 'Chopin: Nocturne (Nocturne-Arpeggio, Triller, Doppelschlag zwischen zwei Noten und 2 weitere). 16 Takte im 3/4-Takt.');
  for (const [en, de_] of [['Bar 4', 'Takt 4'], ['Bars 3 to 5', 'Takte 3 bis 5'], ['Bars 2, 4', 'Takte 2, 4'], ['Bars 1 to 4, 9, 11 to 12', 'Takte 1 bis 4, 9, 11 bis 12'], ['Bars 1, 3 to 5, 8', 'Takte 1, 3 bis 5, 8']]) assert.equal(german(en), de_);
  // every manner and every figure in each of these places
  for (const m of MANNERS) { const all = choice(m.id, m.patterns.map((p) => p.id)); german(figurationLine(all)); german(`${paintedLine(all, all)}. 16 bars of 3/4.`); german(`Slow waltz. Played as: ${figurationLine(all)}`); }
  for (const id of many) { german(figurationLine(choice('own', [id, 'trill']))); german(`${FIGURATION_BY_ID[id].label}: no place for it here`); }
  for (const text of ['In a motet only the top voice is divided, as singers did it. Its cadences stay as composed.', 'In the manner of', 'My own mixture', 'Plain chords', 'Take all figures away', 'Other places', 'The same figures, distributed anew over the same harmony', 'How much is painted', 'At cadences only', 'A few places', 'Mixed in', 'Wherever it fits', 'Where they stand',
    'Choose a manner as a ready palette, or tick single figures below. They are painted into places that suit them; the rest stays as composed.', 'Figurations and ornaments in the manner of',
    'Broken chords, dance rhythms and ornaments, one or several (F: drills the next one alone)', 'An easy piece in plain harmony, with one figure wherever it fits: a drill. On the practice page you can mix several, or take the manner of a composer.']) german(text);
  assert.deepEqual([...missing], []);
});
test('the analysis of every melody and every partimento has German', () => {
  const missing = new Set(), look = (text) => { const list = [], out = say(text, list); for (const m of list) missing.add(m); return out; };
  for (const id of [...MELODY_IDS, ...PIECES.map((p) => p.id)]) {
    const first = openById(id);
    for (const { exercise: x } of [first, ...first.voicings]) {
      const index = indexExercise(x); look(`${x.bars} bars of ${x.metre}${outlineText(x)}. Upper voices: suggestion`);
      for (const b of index.blocks) { look(blockTitle(x, b)); look(blockHint(x, b)); } for (const r of rowsOf(index)) r.turns.forEach(look); for (const h of x.harmonies) look(h.note ?? '');
    }
  }
  look('Loop this part'); assert.equal(say('Close on iii, bass 4 to 3'), 'Schluss auf iii, Bass 4 nach 3'); assert.equal(say('Chords: ii7/IV – IV – I. 6 of E♭ major = 2 of B♭ major. New note: 7, A'), 'Akkorde: ii7/IV – IV – I. 6 in Es-Dur = 2 in B-Dur. Neuer Ton: 7, A'); assert.equal(say('The line closes from IV to I, without a dominant. Chords: IV – I'), 'Die Zeile schließt von der IV zur I, ohne Dominante. Akkorde: IV – I'); assert.deepEqual([...missing], []);
  assert.equal(say('13 bars of 4/4, three-part form A B C D A B. Harmonise the melody.'), '13 Takte im 4/4-Takt, dreiteilige Form A B C D A B. Harmonisiere die Melodie.');
  assert.equal(say('Analysis: 6 parts, keys F major, D minor and B♭ major'), 'Analyse: 6 Teile, Tonarten F-Dur, d-Moll und B-Dur'); assert.equal(say('Analysis: one part, all in B minor'), 'Analyse: ein Teil, durchgehend in h-Moll');
  assert.equal(say('D minor is only touched in passing. New note: ♯7, C♯'), 'd-Moll wird nur vorübergehend berührt. Neuer Ton: ♯7, Cis'); assert.equal(say('The bass goes by step from ♯7 to 3'), 'Der Bass geht schrittweise von ♯7 nach 3'); assert.equal(say('B♭ major, in passing'), 'B-Dur, vorübergehend'); assert.equal(say('Falling scale, 8 to 5'), 'Fallende Tonleiter, 8 nach 5');
  assert.equal(say('6 of A♭ major = 1 of F minor. New note: ♯7, E'), '6 in As-Dur = 1 in f-Moll. Neuer Ton: ♯7, E');
});
test('every message of the checker has German', () => {
  // The messages are read from the source, so a new one cannot be forgotten. What stands in ${} is filled with a likely word.
  const missing = [], folder = new URL('../src/check/rules/', import.meta.url);
  const fill = (t) => t.replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, (x) => (/ \? .*'([^']+)'\}$/.exec(x)?.[1] ?? (/^\$\{q\}/.test(x) ? 'fifth' : /key\.tonic/.test(x) ? 'G#' : /key\.mode/.test(x) ? 'minor' : /name\(/.test(x) ? 'G#' : /keyText/.test(x) ? 'Ab minor' : /d\.kind/.test(x) ? 'seventh' : /language\.label/.test(x) ? 'Romantic' : /label/.test(x) ? 'Romanesca' : /what/.test(x) ? 'Phrase 2' : '3')));
  for (const file of ['counterpoint', 'expression', 'form', 'harmony', 'language', 'modulation', 'sections']) {
    const source = readFileSync(new URL(`${file}.js`, folder), 'utf8');
    for (const m of source.matchAll(/(?:say\(|(?:error|warning|info)'\) ?, |(?:error|warning|info)', |severity, |level, |\], )('(?:[^'\\]|\\.)+'|`[^`]+`)/g)) {
      const text = fill(m[1].slice(1, -1)); if (!/[a-z]{3} /.test(text) || /unknown pattern|\$\{|: 3$|shared chord is|may not be followed|The form is 3|closes with 3/.test(text)) continue;
      const left = []; say(`${text}, bar 4, beat 1`, left); if (left.length) missing.push(text);
    }
  }
  assert.deepEqual(missing, []);
});
test('what the checker says about ways of modulating has German, and both readings of its messages', () => {
  const source = readFileSync(new URL('../src/check/rules/modulation.js', import.meta.url), 'utf8'), missing = new Set();
  const ways = [...source.matchAll(/^ {2}\w+: \[.*, '((?:[^'\\]|\\.)+)'\],?$/gm)].map((m) => m[1]); assert.ok(ways.length >= 15, `${ways.length} ways`);
  for (const text of [...ways, 'it belongs to the way back to the home key', 'it belongs to the way out of the home key']) { const list = []; say(`${MEANS[0].label}: ${text}, bar 4, beat 1`, list); for (const m of list) missing.add(m); }
  assert.deepEqual([...missing], []);
  assert.equal(say('The cadence in Ab minor comes later than six bars after the link'), 'Die Kadenz in as-Moll kommt später als sechs Takte nach der Überleitung');
  assert.equal(say('The cadence in Ab minor comes later than eight bars after the link'), 'Die Kadenz in as-Moll kommt später als acht Takte nach der Überleitung');
});
test('romantic tunes: titles, works, versions, chords and what the page says about them have German', () => {
  const missing = new Set(), look = (text) => { const list = [], out = say(text, list); for (const m of list) missing.add(m); assert.doesNotMatch(out, /\b(?:no\. \d|bars?|major|minor|from|first|after)\b/, text); return out; };
  for (const h of ROMANTIC) {
    const id = `melody-${h.id}`; look(h.title); look(h.work); look(`${h.title} (${h.by}, ${h.work})`); look(`${h.title} (${h.by}, ${h.work}), ${h.key.replace('b ', '♭ ').replace('#', '♯')}, 16 bars of ${h.metre}`); look(`Score, ${h.title}, 16 bars`);
    look(`${h.by}, ${h.work}. 16 bars of ${h.metre}. Harmonise the melody. This is not partimento`); look(`${h.by}'s own bass and chords, not checked`);
    for (const { grade, label } of versionsOf(id)) { look(label); const ex = buildMelody(id, grade).exercise; for (const x of ex.harmonies) if (x.note) look(x.note); for (const b of ex.blocks) look(b.label); }
  }
  assert.deepEqual([...missing], []);
  assert.equal(say('Chopin, op. 28 no. 7. 16 bars of 3/4. Harmonise the melody. This is not partimento'), 'Chopin, op. 28 Nr. 7. 16 Takte im 3/4-Takt. Harmonisiere die Melodie. Das ist kein Partimento');
  for (const h of ROMANTIC.filter((x) => /[äöü]|blume|widmung|Wilder/i.test(x.title + x.id))) assert.equal(say(h.title), h.title, 'a German title stays');
});
test('texts of the pages about blocks, styles and romantic tunes have German', () => {
  const missing = new Set(), look = (text) => { const list = []; say(text, list); for (const m of list) missing.add(m); };
  const read = (file) => readFileSync(new URL(`../src/ui/${file}.js`, import.meta.url), 'utf8');
  for (const c of GROUPS) look(c.label);
  for (const l of Object.values(LANGUAGES)) { look(l.label); look(l.period); look(l.hint); }
  const styles = [.../const STYLE_NOTE = \{([\s\S]+?)\n\};/.exec(read('controls'))[1].matchAll(/: '([^']+)'/g)]; assert.ok(styles.length > 10); for (const m of styles) look(m[1]);
  const book = /\n {2}romantic: \(\) => \[([\s\S]+?)\] \};/.exec(read('pieces'))[1]; for (const m of book.matchAll(/text: '((?:[^'\\]|\\.)+)'/g)) look(m[1].replaceAll("\\'", "'"));
  for (const text of ['Romantic melodies', 'Chopin, Mendelssohn, Schumann', 'Chopin', 'Mendelssohn', 'Schumann', `${ROMANTIC.length} famous tunes by Chopin, Mendelssohn and Schumann. Find the harmony, then compare it with theirs`, 'Bass and chords come from the score. Alto and tenor are ours: the piano writes them as arpeggios and full chords.']) look(text);
  assert.deepEqual([...missing], []);
});
test('a composed romantic piece: title, parts, coda, notices and findings have German, Italian words of expression stay', () => {
  const missing = new Set(), look = (text) => { const list = [], out = say(text, list); for (const m of list) missing.add(m); return out; }, roles = new Set(), words = new Set();
  for (const g of GENRES.filter((x) => x.language === 'romantic')) for (const mode of g.mode ? [g.mode] : ['major', 'minor']) {
    const { exercise: ex, report, issues } = generate(genreSettings(g.id, { key: { tonic: 'G', mode }, seed: 5 }));
    look(ex.title); for (const b of ex.blocks) { look(blockTitle(ex, b)); roles.add(b.role); }
    for (const x of [...issues, ...report.findings]) look(x.message);
    for (const w of ex.expression?.words ?? []) words.add(w.text);
    const xml = toMusicXml(ex, { say: look, blockLabels: true, keyLabels: true }); for (const w of ex.expression?.words ?? []) assert.ok(xml.includes(`xml:lang="it">${w.text}<`), w.text);
  }
  for (const word of Object.keys(de.short)) assert.ok(BLOCKS.some((b) => standaloneLabel(b.id).split(/[ ,]/)[0] === word), `${word} begins no block`);
  assert.ok(roles.has('coda')); assert.ok(words.size > 2); assert.deepEqual([...missing], []);
});
test('a motet: modes, manners, names of its parts and what the panel says have German', () => {
  const missing = new Set(), look = (text) => { const list = [], out = say(text, list); for (const m of list) missing.add(m); return out; };
  for (const x of [...Object.values(CHURCH_MODES), ...Object.values(MOTET_MANNERS)]) { look(x.label); if (x.hint) look(x.hint); }
  for (const manner of Object.keys(MOTET_MANNERS)) for (const [seed, churchMode] of [[3, 'dorian'], [4, 'mixolydian']]) {
    const ex = generate({ ...genreSettings('motet', { key: { tonic: 'G', mode: CHURCH_MODES[churchMode].key }, seed }), motet: { churchMode, manner }, bars: 16 }).exercise;
    look(motetLine(ex)); for (const b of ex.blocks) { look(blockTitle(ex, b)); look(motetHint(ex, b)); }
  }
  look('Loop Line 1, tune: tenor, C Dorian'); look('Loop: Line 2, long notes: bass');
  assert.deepEqual([...missing], []);
  assert.equal(say('Motet in B♭ Dorian'), 'Motette in B-Dorisch'); assert.equal(say('Cadence on B'), 'Kadenz auf H');
  assert.equal(say('24 bars of 2/2, 4 points of imitation, in the manner of early Monteverdi'), '24 Takte im 2/2-Takt, 4 Imitationsabschnitte, in der Manier des frühen Monteverdi');
});
test('the chorales of a motet: titles, prints, what the page says about them and the file have German', () => {
  const missing = new Set(), look = (text) => { const list = [], out = say(text, list); for (const m of list) missing.add(m); return out; };
  for (const c of CHORALES) {
    look(c.title); look(c.print); const label = CHURCH_MODES[c.mode].label;
    for (const text of [`Melody as in ${c.print}. It is in the ${label} mode and sets the church mode.`, `The seed draws one that fits, now "${c.title}". It is in the ${label} mode and sets the church mode.`, `Melody: J. Zahn, Die Melodien der deutschen evangelischen Kirchenlieder, no. ${c.zahn}`]) assert.doesNotMatch(look(text), /\b(?:the|mode|as in|no\.)\b/, text);
    const s = (bars, voices, churchMode) => normaliseSettings({ ...genreSettings('motet', {}), bars, texture: { voices }, motet: { manner: 'praetorius', tune: c.id, churchMode } });
    for (const x of [s(12, 3, 'lydian'), s(16, 4, 'aeolian'), s(32, 3, 'auto')]) for (const i of x.issues) look(i.message);
    const ex = { bars: 24, metre: '4/4', motet: { manner: 'praetorius', points: [], tune: { chorale: c.id, names: c.lines.map((l) => l.name), lines: c.lines } } };
    assert.match(look(motetLine(ex)), /^Choral „.*“ \(.*\), Zeilen 1, .* und .*, 24 Takte im 4\/4-Takt, in der Manier von Praetorius$/); assert.match(look(choraleText(ex)), /^Choral „/);
  }
  for (const text of ['Tune', 'New tune', 'Any chorale', 'The program invents a tune of two to four lines.', 'Unknown chorale, set to "New tune"', 'Line 4-5, long notes: tenor', 'Line 4-5, rising motif', 'Line 4-5, falling motif', 'Line 4-5, in chords', 'Line 4-5 of the tune in the soprano, all voices move together.', 'Line 4-5 of the tune is imitated. The bass sings all of it. Entries: alto, bass.', 'Line 4-5 of the tune: first its beginning in the other voices, then the whole line in long notes in the alto. Entries: tenor, bass.', 'Loop Line 4-5, tune: alto, G Mixolydian', 'The beginning of line 4-5 rises step by step in close imitation. The tenor sings the whole line.',
    'Line 4-5 of the tune in long notes in the tenor. The other voices enter with its beginning. Entries: soprano, alto.']) look(text);
  assert.deepEqual([...missing], []);
  assert.equal(say('"Vom Himmel hoch, da komm ich her" does not go into 12 bars with 3 voices; set to 24'), '„Vom Himmel hoch, da komm ich her“ passt mit 3 Stimmen nicht in 12 Takte; eingestellt sind 24.');
});
test('every message of the checker of motets has German', () => {
  // Texts that the checker puts together from parts are written out here.
  const PARTS = /^(Note too|Fourth against the lowest voice|Hardly hidden parallel|Leap of|Fewer than \$|The (upper line|falling line|bass) of the cadence$)/, WHOLE = ['Note too low', 'Note too high', ...['fifths', 'octaves', 'unisons'].map((x) => `Hardly hidden parallel ${x}`),
    ...['a diminished fourth', 'a tritone', 'a diminished fifth', 'an augmented fifth', 'an augmented second', 'more than an octave', 'a major sixth', 'a seventh'].map((x) => `Leap of ${x}`), 'Fewer than four notes are imitated', 'Fewer than three notes are imitated',
    ...['on two notes struck together', ': the held note was not prepared long enough', ': the held note falls on a weak beat', ': the held note does not resolve down by step', ': the held note is held too long before it resolves'].map((x) => `Fourth against the lowest voice${x[0] === ':' ? x : ` ${x}`}`),
    ...['upper line', 'falling line', 'bass'].map((x) => `The ${x} of the cadence without a note before the arrival`), 'The upper line of the cadence does not go from the leading note to the goal', 'The falling line of the cadence does not go down by step to the goal', 'The bass of the cadence does not go from the fifth to the goal'];
  const missing = new Set(), files = ['motet.js', ...['lines', 'shape', 'counterpoint', 'claims', 'style', 'finish', 'tune'].map((x) => `motet/${x}.js`)];
  for (const file of files) for (const line of readFileSync(new URL(`../src/check/${file}`, import.meta.url), 'utf8').split('\n')) for (const m of line.replace(/\/\/ .*$|^\s*\/?\*.*$/, '').matchAll(/'([A-Z](?:[^'\\]|\\.)*)'|`([A-Z][^`]*)`/g)) {
    const text = (m[1] ?? m[2]).replaceAll("\\'", "'"); if (!/[a-z]+ [a-z]+/.test(text) || PARTS.test(text)) continue;
    const said = text.replace(/\$\{[^}]*(?:\+ 1|bar|\bn\b)[^}]*\}/g, '3').replace(/\$\{[^}]*\}/g, 'G#'), list = []; say(`${said}, bar 4, beat 1`, list); if (list.length) missing.add(said);
  }
  for (const text of WHOLE) { const list = []; say(`${text} in the tenor, bar 4, beat 1`, list); if (list.length) missing.add(text); }
  assert.deepEqual([...missing], []);
});

test('a slow sonata movement: its parts, versions, notices, page and checker have German', () => {
  const missing = new Set(), look = (text) => { const list = [], out = say(text, list); for (const m of list) missing.add(`${m} in: ${text}`); return out; };
  for (const x of [...DETAILS, ...Object.values(PARTS)]) { look(x.label); look(x.hint); }
  const { exercise: ex } = generate(genreSettings('adagio', { key: { tonic: 'G', mode: 'minor' }, seed: 3 }));
  for (const b of ex.blocks) { look(blockTitle(ex, b)); look(blockHint(ex, b)); look(`Loop ${blockTitle(ex, b)}, G minor`); }
  assert.match(look(sonataLine(ex)), /^16 Takte im 4\/4-Takt, nach den langsamen Sätzen Corellis\. Thema, /);
  assert.equal(look(ex.title), 'Langsamer Sonatensatz in g-Moll');
  for (const s of [{ bars: 8 }, { bars: 32 }, { metre: '3/4' }, { texture: { voices: 2 } }]) for (const i of normaliseSettings({ ...genreSettings('adagio', {}), ...s }).issues) look(`${i.message}.`);
  for (const text of ['None: this piece is composed as a whole', 'How much is written out', 'The piece is now made of building blocks. Choose "Slow sonata movement" under "Form" to go back.',
    'A slow sonata movement is composed as a whole and finds its own keys. Choose building blocks, related keys, a style or another metre, and you get a piece made of those instead.',
    '16 bars of 4/4 in G minor, slow sonata movement, a theme, its answer, a climax and the theme again.', 'Slow sonata movement: metre, tempo, form and voices are set. You can change all of them.']) look(text);
  const source = readFileSync(new URL('../src/check/sonata.js', import.meta.url), 'utf8');
  const found = [...source.matchAll(/say\('(?:error|warning)', ('[^']+'|k === 5 \? '[^']+' : '[^']+')/g)].flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])); assert.ok(found.length > 12);
  for (const text of found) for (const where of [', bar 4, beat 2', ' in the alto, bar 4, beat 1.5', ' between soprano and bass, bar 4, beat 1']) look(text + where);
  assert.deepEqual([...missing], []);
});

test('the Compose page: names of groups and sections, what is set in them and the search have German', () => {
  const missing = new Set(), look = (text) => { const list = [], out = say(text, list); for (const m of list) missing.add(`${m} in: ${text}`); return out.replace(/[\u2068\u2069\u00ad]/g, ''); };
  // names and introductions are read from the source, so a new section cannot be forgotten
  const controls = readFileSync(new URL('../src/ui/controls.js', import.meta.url), 'utf8'), sections = readFileSync(new URL('../src/ui/sections.js', import.meta.url), 'utf8');
  const parts = [...controls.matchAll(/part\('(\w+)', '([^']+)', (?:null|'([^']+)')/g)], groups = [...controls.matchAll(/\{ id: '\w+', title: '([^']+)', parts:/g)]; assert.ok(parts.length >= 13 && groups.length >= 5);
  for (const [, , title, intro] of parts) { look(title); if (intro) look(intro); } for (const [, title] of groups) look(title);
  const own = [...sections.matchAll(/(?:text: |label': |placeholder: |\? |: )'([A-Z][^']+)'/g)].map((m) => m[1]); assert.ok(own.length > 9); own.forEach(look);
  const view = (figuration, sound = 'plucked', realisation = 'guide') => ({ figuration, sound, realisation }), plainly = { manner: 'own', patterns: [], amount: 'some' };
  const status = (s, v = view(plainly), idea = null) => { const raw = { ...structuredClone(DEFAULT_SETTINGS), ...s }, lines = statusOf(normaliseSettings(raw).settings, raw, v, idea); return Object.fromEntries(Object.entries(lines).map(([k, x]) => [k, look(x)])); };
  const sonata = status(genreSettings('adagio', { key: { tonic: 'G', mode: 'minor' } })); assert.equal(sonata.key, 'g-Moll, findet seine Tonarten selbst'); assert.equal(sonata.blocks, 'In einem langsamen Sonatensatz nicht verwendet'); assert.equal(sonata.form, 'Langsamer Sonatensatz');
  assert.match(status(genreSettings('motet', { key: { tonic: 'D', mode: 'minor' } })).key, /^D-Dorisch$/);
  for (const g of GENRES) status(genreSettings(g.id, {})); for (const c of COMBINATIONS) status({}, view(plainly), c.id);
  for (const f of ['free', 'auto', 'custom']) status({ form: { id: f, scheme: 'ABACA', returns: 'same' } });
  for (const b of BLOCKS) status({ blocks: [{ id: b.id, weight: 2 }] }); for (const x of MEANS) status({ modulation: { enabled: true, targets: ['V'], count: 'auto', means: [x.id] } });
  for (const x of MANNERS) status({}, view({ manner: x.id, patterns: x.patterns.map((p) => p.id), amount: 'some' }, 'harpsichord', 'full'));
  for (const bassDiminution of ['none', 'light', 'full']) for (const upperDiminution of ['none', 'light', 'florid']) status({ bassDiminution, upperDiminution, tempo: 60 }, view(plainly, 'piano', 'none'));
  for (const handSpan of ['octave', 'ninth', 'tenth']) for (const position of ['auto', 1, 2, 3]) status({ texture: { voices: 4, position, handSpan } });
  assert.equal(status({ style: 'strict', difficulty: 3, form: { id: 'free' } }).style, 'Strenge Übung, Schwierigkeit 3 von 5');
  assert.equal(look(`Nothing found for "${untouched('major bars')}". Try a shorter word.`), 'Nichts gefunden zu „major bars“. Versuche es mit einem kürzeren Wort.');
  assert.equal(look(`Not among the present options: "${untouched('Omnibus 7')}".`), 'Nicht unter den jetzigen Möglichkeiten: „Omnibus 7“.'); look('In this list: Compound cadence, Cudworth cadence, Mozart, Chopin: Nocturne and 3 more'); look('Romantic: 4'); look('Motet: 2');
  assert.deepEqual([...missing], []);
});
