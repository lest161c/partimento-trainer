// Importing scores in a real browser: button, drop, composer, folder, a corrected figure, reload, German, phone. The scores are written here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, wait } from './browser.mjs';
import { translator } from '../../src/ui/lang/translate.js';
import { de } from '../../src/ui/lang/de.js';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href;
/** "C3:4 D3:4" -> notes of MusicXML (4 = a quarter), with figures before a note: "D3:4:6/5". */
const note = (word) => {
  const [name, len, figures] = word.split(':'), type = { 16: 'whole', 8: 'half', 4: 'quarter', 2: 'eighth' }[len];
  const list = figures ? `<figured-bass>${figures.split('/').map((f) => `<figure>${/^[#bn]/.test(f) ? `<prefix>${{ '#': 'sharp', b: 'flat', n: 'natural' }[f[0]]}</prefix>` : ''}${/\d/.test(f) ? `<figure-number>${f.replace(/\D/g, '')}</figure-number>` : ''}</figure>`).join('')}</figured-bass>` : '';
  const pitch = name === 'r' ? '<rest/>' : `<pitch><step>${name[0]}</step>${name[1] === '#' ? '<alter>1</alter>' : ''}<octave>${name.at(-1)}</octave></pitch>`;
  return `${list}<note>${pitch}<duration>${len}</duration><voice>1</voice><type>${type}</type></note>`;
};
function musicXml({ title = '', composer = '', parts, first = 1 }) {
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0">${title && `<work><work-title>${title}</work-title></work>`}${composer && `<identification><creator type="composer">${composer}</creator></identification>`}<part-list>${parts.map(([name], i) => `<score-part id="P${i + 1}"><part-name>${name}</part-name></score-part>`).join('')}</part-list>${parts.map(([, clef, text], i) => `<part id="P${i + 1}">${text.split('|').map((bar, b) => `<measure number="${first + b}">${b ? '' : `<attributes><divisions>4</divisions><key><fifths>1</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>${clef}</sign><line>${clef === 'G' ? 2 : 4}</line></clef></attributes>`}${bar.trim().split(' ').map(note).join('')}</measure>`).join('')}</part>`).join('')}</score-partwise>`;
}
const UPPER = 'D5:8 C5:8 | B4:8 D5:8 | C5:8 A4:8 | B4:16', LOWER = 'B4:8 A4:8 | G4:8 B4:8 | A4:8 F#4:8 | G4:16', BASS = 'G3:4 B3:4:6 F#3:4:6/5 D3:4 | G3:4 E3:4:6 G3:4 B2:4:6 | C3:4:6 A2:4 D3:4 D3:4:7 | G2:16';
const TRIO = musicXml({ title: 'Trio in G', composer: 'A. Nonimo', parts: [['Violino I', 'G', UPPER], ['Violino II', 'G', LOWER], ['Organo', 'F', BASS]] });
const PLAIN = (title, more = {}) => musicXml({ title, parts: [['Soprano', 'G', UPPER], ['Alto', 'G', LOWER], ['Basso', 'F', BASS.replace(/:(\d+):[\d/#]+/g, ':$1')]], ...more });

const files = (list) => `[${list.map(([name, text]) => `new File([${JSON.stringify(text)}], ${JSON.stringify(name)})`).join(',')}]`;
const choose = (p, list) => p.eval(`(() => { const t = new DataTransfer(); for (const f of ${files(list)}) t.items.add(f); const i = document.getElementById('score-files'); i.files = t.files; i.dispatchEvent(new Event('change')); })()`);
const drop = (p, list) => p.eval(`(() => { const t = new DataTransfer(); for (const f of ${files(list)}) t.items.add(f); for (const type of ['dragover', 'drop']) { document.body.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: t })); if (type === 'dragover') window.overlay = document.getElementById('drop-over').matches(':popover-open') && document.getElementById('drop-over').textContent; } })()`);
const ready = (p) => p.until('document.getElementById("import-dialog").open && !document.getElementById("import-go").disabled && document.querySelectorAll(".figure-spot").length > 0');
const closed = (p) => p.until('!document.getElementById("import-dialog").open'), drawn = (p) => p.until('document.body.dataset.page==="practice" && document.querySelectorAll("#practice-page .sheet g.note").length>0');
const text = (p, sel) => p.eval(`document.querySelector(${JSON.stringify(sel)}).textContent`), value = (p, id) => p.eval(`document.getElementById("${id}").value`), count = (p, sel) => p.eval(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
const set = (p, id, v, type = 'change') => p.eval(`(() => { const s = document.getElementById('${id}'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('${type}')); })()`);
const shelf = async (p) => { await p.click('tab-pieces'); await p.click('book-own'); };
/** The real key, as the browser needs it to close a dialog. */
const escape = async (p) => { for (const type of ['keyDown', 'keyUp']) await p.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); };
const spot = (at, what = 'click()') => `document.querySelector('.figure-spot[data-at="${at}"]').${what}`, redrawn = (p, at, label) => p.until(`document.querySelector('.figure-spot[data-at="${at}"]')?.getAttribute('aria-label') === ${JSON.stringify(label)}`);

test('a score with a printed continuo: the button, a corrected figure, a new folder, practice, reload, saving', async () => {
  const p = await openPage(FILE, { width: 1366, height: 900 });
  try {
    await shelf(p); await p.eval('document.getElementById("score-files").addEventListener("click", (e) => { e.preventDefault(); window.asked = true; })'); await p.click('import-scores'); assert.equal(await p.eval('window.asked'), true);
    await choose(p, [['trio.musicxml', TRIO]]); await ready(p);
    assert.equal(await value(p, 'import-title'), 'Trio in G'); assert.equal(await value(p, 'import-composer'), 'A. Nonimo'); assert.equal(await text(p, '#import-bass option:checked'), 'Organo'); assert.equal(await value(p, 'import-figures'), 'printed');
    assert.match(await text(p, '#import-how'), /^Figures as printed\./); assert.equal(await p.eval(spot('0:16', 'getAttribute("aria-label")')), 'Bar 1, B: figure 6');
    // with the mouse
    await p.eval(spot('0:16')); assert.equal(await value(p, 'figure-input'), '6'); await p.eval('document.getElementById("figure-input").value = "six"'); await p.click('figure-ok'); assert.match(await text(p, '#figure-editor [role=alert]'), /is not a figure/);
    await p.eval('document.getElementById("figure-input").value = "6 5"'); await p.click('figure-ok'); await redrawn(p, '0:16', 'Bar 1, B: figure 6 5, corrected'); assert.match(await text(p, '#import-how'), /1 figure corrected by you/);
    // with the keyboard: the focus is on the note again, the arrow goes to the next one, a digit opens the field
    assert.equal(await p.eval('document.activeElement.dataset.at'), '0:16'); await p.press('ArrowRight'); assert.equal(await p.eval('document.activeElement.dataset.at'), '0:32');
    await p.press('7', 'Digit7', '7'); assert.equal(await value(p, 'figure-input'), '7'); await escape(p); assert.equal(await p.eval('document.getElementById("import-dialog").open && !document.getElementById("figure-editor")'), true); assert.equal(await p.eval('document.activeElement.dataset.at'), '0:32');
    // another excerpt keeps the correction
    await set(p, 'import-from', '1'); await wait(400); await ready(p); assert.equal(await count(p, '.figure-spot.own'), 0); await set(p, 'import-from', '0'); await redrawn(p, '0:16', 'Bar 1, B: figure 6 5, corrected');
    await set(p, 'import-folder', 'new'); await p.click('import-go'); assert.equal(await p.eval('document.getElementById("import-folder-new").getAttribute("aria-invalid")'), 'true'); await set(p, 'import-folder-new', 'Trio sonatas', 'input');
    await p.click('import-go'); await closed(p);
    assert.equal(await p.eval('document.querySelector("details.folder").open'), true); assert.match(await text(p, 'details.folder summary'), /^Trio sonatas 1 piece/); assert.match(await text(p, '#import-note'), /^A\. Nonimo: Trio in G is on your shelf now\./);
    await p.click('import-practise'); await drawn(p);
    assert.equal(await text(p, '#exercise-title'), 'A. Nonimo: Trio in G, G major'); assert.equal(await text(p, '.exercise-sub'), '4 bars of 4/4. Figures as printed. Upper voices: suggestion'); assert.equal(await p.eval('document.getElementById("new-variant").hidden'), true, 'the only piece in its folder');
    const figures = 'JSON.stringify(partimento.practice.exercise.harmonies.map((h) => h.figures.map((f) => f.number)))'; assert.match(await p.eval(figures), /^\[\[\],\[6,5\],\[6,5\]/);
    // the parts of the score
    await set(p, 'voicing', '1'); await wait(500); assert.equal(await text(p, '#voicing option:checked'), 'The original parts'); assert.match(await text(p, '.exercise-sub'), /The original parts$/); assert.equal(await p.eval('document.getElementById("figuration").disabled'), true); assert.match(await text(p, '#report summary'), /not checked/);
    assert.equal(await p.eval('partimento.practice.exercise.notes.S.map((n) => n.pitch.step + n.pitch.octave).join(" ")'), 'D5 C5 B4 D5 C5 A4 B4');
    await p.click('next-key'); await wait(500); const title = await text(p, '#exercise-title'); assert.equal(title, 'A. Nonimo: Trio in G, D major');
    await wait(300); await p.eval('location.reload()'); await wait(800); await drawn(p); assert.equal(await text(p, '#exercise-title'), title); assert.equal(await value(p, 'voicing'), '1');
    // a link knows nothing of it
    const hash = await p.eval('atob(location.hash.slice(3).replaceAll("-", "+").replaceAll("_", "/"))'); assert.ok(!/imported|saved|Nonimo/.test(hash)); assert.equal(JSON.parse(hash).open, false); await p.click('share'); assert.match(await text(p, '#toast'), /cannot travel in a link/);
    // saved again: the same piece, with its source, composer and folder
    await p.eval('document.getElementById("save-menu").showPopover()'); await wait(100); await p.eval('document.getElementById("save-name").value = "Trio, slow"; document.getElementById("save-tags").value = "duet"'); await p.click('save-again'); await wait(500);
    assert.equal(await text(p, '#exercise-title'), 'A. Nonimo: Trio, slow, D major');
    const kept = JSON.parse(await p.eval('localStorage.getItem("partimento-trainer/pieces/v1")')); assert.equal(kept.length, 1); assert.deepEqual([kept[0].name, kept[0].composer, kept[0].folder, kept[0].tags.join(), kept[0].voicing, kept[0].data], ['Trio, slow', 'A. Nonimo', 'Trio sonatas', 'duet', 1, null]); assert.ok(kept[0].source);
    await p.click('tab-home'); assert.match(await text(p, '#home-continue'), /A\. Nonimo: Trio, slow/); await p.click('home-continue'); await drawn(p); assert.equal(await text(p, '#exercise-title'), 'A. Nonimo: Trio, slow, D major');
    // taken off the shelf, then loaded again: no other piece is composed in its place
    await shelf(p); for (const _ of [1, 2]) await p.eval('document.querySelector("[id^=remove-]").click()'); await p.click('tab-practice'); await wait(300); await p.eval('location.reload()'); await wait(900);
    assert.equal(await p.eval('document.body.dataset.page'), 'pieces'); assert.match(await text(p, '#toast'), /no longer on your shelf/); assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('several files are dropped: one without a composer asks, a PDF is refused, folders are searched and changed', async () => {
  const p = await openPage(FILE, { width: 1366, height: 900 });
  try {
    await drop(p, [['bad.pdf', '%PDF-1.7 nothing'], ['one.xml', PLAIN('Piece 2')], ['two.xml', PLAIN('Piece 10')], ['three.xml', PLAIN('Aria', { composer: 'B. Nota', first: 21 })]]);
    assert.match(await p.eval('window.overlay'), /Drop the scores here/); assert.equal(await p.eval('document.getElementById("drop-over").matches(":popover-open")'), false); await ready(p);
    assert.equal(await count(p, '#import-files li'), 4); assert.match(await text(p, '#import-files li.bad'), /bad\.pdfA PDF or a picture cannot be read/); assert.equal(await text(p, '#import-go'), 'Import 3 pieces');
    assert.equal(await value(p, 'import-title'), 'Piece 2', 'the first file that can be read is open'); assert.match(await text(p, '#import-how'), /^Figures read from the other parts, a suggestion\./); assert.equal(await p.eval('document.getElementById("import-composer").hasAttribute("aria-invalid")'), true);
    await p.click('import-go'); await wait(100); assert.equal(await p.eval('document.getElementById("import-dialog").open && document.activeElement.id'), 'import-composer'); assert.match(await text(p, '#import-status'), /^2 pieces have no composer yet/);
    await set(p, 'import-composer', 'C. Terzo', 'input'); assert.equal(await text(p, '#import-composer-all'), 'Use for all 2 files without a composer'); await p.click('import-composer-all'); assert.equal(await p.eval('document.querySelectorAll("#import-files small")[2].textContent'), '4 bars of 4/4');
    await p.eval('document.querySelectorAll("#import-files .import-file")[3].click()'); await p.until(`document.querySelector('.figure-spot')?.getAttribute('aria-label').startsWith('Bar 21,')`); assert.equal(await value(p, 'import-composer'), 'B. Nota', 'what the file says stays'); // numbered as in the score
    await set(p, 'import-folder', 'new'); await set(p, 'import-folder-new', 'Lessons', 'input'); await p.click('import-go'); await closed(p);
    assert.match(await text(p, '#import-note'), /^3 pieces are on your shelf now\.\s*1 file could not be imported\.\s*bad\.pdf: A PDF or a picture cannot be read/);
    const names = () => p.eval('[...document.querySelectorAll(".folder .piece b")].map((b) => b.textContent).join()'); assert.equal(await names(), 'Aria,Piece 2,Piece 10', 'by composer, then by number');
    await p.eval('document.querySelectorAll(".folder .piece > button")[1].click()'); await drawn(p); assert.equal(await text(p, '#exercise-title'), 'C. Terzo: Piece 2, G major'); assert.match(await text(p, '.exercise-sub'), /Figures read from the other parts/);
    await p.click('new-variant'); await wait(500); await drawn(p); assert.match(await text(p, '#exercise-title'), /Piece 10/); await p.click('new-variant'); await wait(500); await drawn(p); assert.match(await text(p, '#exercise-title'), /^B\. Nota: Aria/); assert.match(await text(p, '.exercise-sub'), /^4 bars of 4\/4, from bar 21 of the score\./);
    // the search knows composers and folders
    await shelf(p); const search = async (w) => { await set(p, 'library-search', w, 'input'); return count(p, '#pieces-page .piece'); };
    assert.equal(await search('terzo'), 2); assert.equal(await search('lessons aria'), 1); assert.equal(await search('#imported'), 3); await p.click('library-clear'); await p.click('book-own');
    // moving: to no folder, and the next import suggests the folder used last
    await p.eval('document.querySelector(".folder [id^=move-s]").click()'); assert.match(await text(p, '#move-menu'), /B\. Nota: Aria/); await set(p, 'move-folder', ''); await p.click('move-go'); await wait(100); assert.equal(await names(), 'Piece 2,Piece 10'); assert.match(await text(p, '.open-book'), /In no folder/);
    await p.eval('document.querySelector(".folder [id^=move-s]").click()'); await p.click('move-go'); await choose(p, [['four.xml', PLAIN('Piece 3')]]); await ready(p); assert.equal(await value(p, 'import-folder'), '=Lessons'); assert.equal(await p.eval('document.querySelector("#import-composers option").value'), 'B. Nota');
    await p.click('import-unknown'); await p.click('import-go'); await closed(p); assert.equal(await text(p, '.folder .piece b'), 'Piece 3'); assert.deepEqual(p.problems, []);
    // a shelf file goes the old way, a score with the same drop the new one
    const file = JSON.stringify({ format: 'partimento-trainer-pieces', version: 1, pieces: [{ id: 'abc', name: 'From a file', piece: '1-1', saved: 1 }] });
    await drop(p, [['shelf.json', file]]); await wait(300); assert.equal(await p.eval('document.getElementById("import-dialog").open'), false); assert.match(await text(p, '#toast'), /1 piece added/); assert.match(await text(p, '.open-book'), /From a file/); assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('the choices: another bass, the rule of the octave, leaving with corrections asks', async () => {
  const p = await openPage(FILE, { width: 1366, height: 900 });
  try {
    await drop(p, [['trio.musicxml', TRIO]]); await ready(p);
    await set(p, 'import-figures', 'octave'); await p.until('document.getElementById("import-how").textContent.startsWith("Figures by the rule of the octave")'); await set(p, 'import-key', 'E minor'); await wait(300);
    await set(p, 'import-bass', 'P2'); await wait(300); assert.equal(await p.eval('document.querySelector("#import-figures option").disabled'), true, 'no printed figures in a violin'); await ready(p); assert.match(await p.eval('document.querySelector(".figure-spot").getAttribute("aria-label")'), /^Bar 1, B:/);
    await set(p, 'import-bass', 'P3'); await p.until('document.getElementById("import-how").textContent.startsWith("Figures as printed")'); await wait(500); await ready(p);
    await p.eval(spot('1:0')); await p.eval('document.getElementById("figure-input").value = "#"'); await p.click('figure-ok'); await redrawn(p, '1:0', 'Bar 2, G: figure ♯, corrected');
    await escape(p); await wait(100); assert.equal(await p.eval('document.getElementById("import-dialog").open'), true); assert.match(await text(p, '#import-status'), /corrections would be lost/); assert.equal(await text(p, '#import-cancel'), 'Really discard?'); await p.click('import-undo'); await redrawn(p, '1:0', 'Bar 2, G: plain triad'); assert.equal(await text(p, '#import-cancel'), 'Cancel');
    // closed and opened again in one breath: the late event of closing must not empty the new dialog
    await p.eval(`(() => { document.getElementById('import-cancel').click(); void partimento.importer.take(${files([['alone.xml', musicXml({ title: 'Alone', composer: 'D', parts: [['Basso', 'F', BASS.replace(/:(\d+):[\d/#]+/g, ':$1')]] })]])}); })()`); assert.equal(await p.eval('localStorage.getItem("partimento-trainer/pieces/v1")'), null); await ready(p); assert.match(await text(p, '#import-how'), /rule of the octave/); await p.click('import-go'); await closed(p); await p.click('import-practise'); await drawn(p); assert.match(await text(p, '.exercise-sub'), /Figures by the rule of the octave/);
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('a figure that is typed but not confirmed is kept; one that cannot be read stays open; two figures divide a note', async () => {
  const p = await openPage(FILE, { width: 1366, height: 768 });
  const type = (v) => p.eval(`document.getElementById('figure-input').value = ${JSON.stringify(v)}`), label = (at) => p.eval(spot(at, 'getAttribute("aria-label")')), figures = 'JSON.stringify(partimento.practice.exercise.harmonies.slice(0, 7).map((h) => h.figures.map((f) => f.number).join("/")))';
  try {
    await drop(p, [['trio.musicxml', TRIO]]); await ready(p);
    await p.eval(spot('0:16')); await type('7'); await p.eval(spot('0:48')); await redrawn(p, '0:16', 'Bar 1, B: figure 7, corrected'); await p.until('document.activeElement.id === "figure-input"'); assert.match(await text(p, '#figure-editor label'), /^Figure in bar 1, D/);
    await type('qq'); await p.eval(spot('0:0')); assert.match(await text(p, '#figure-editor [role=alert]'), /is not a figure/); assert.match(await text(p, '#figure-editor label'), /^Figure in bar 1, D/); await p.click('import-go'); assert.equal(await p.eval('document.getElementById("import-dialog").open'), true);
    assert.equal(await p.eval('document.getElementById("figure-editor").getBoundingClientRect().bottom <= document.querySelector(".import-details").getBoundingClientRect().bottom + 1'), true, 'the message is in sight');
    await set(p, 'import-from', '1'); assert.equal(await value(p, 'import-from'), '0', 'another excerpt waits too'); assert.match(await text(p, '#figure-editor [role=alert]'), /is not a figure/);
    await type('7 6'); await p.click('figure-ok'); await redrawn(p, '0:48', 'Bar 1, D: figure 7, corrected'); assert.equal(await label('0:56'), 'Bar 1, D: figure 6'); await p.eval(spot('0:48')); assert.equal(await value(p, 'figure-input'), '7 6', 'as it was typed'); await p.click('figure-ok'); await wait(100); assert.equal(await count(p, '#figure-editor'), 0);
    await p.eval(spot('1:0')); await type('5'); await p.click('import-go'); await closed(p); await p.click('import-practise'); await drawn(p); assert.equal(await p.eval(figures), '["","7","6/5","7","6","5","6"]'); assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
test('corrections: a part with an evil name, a short first bar; equal titles, remarks about other bars', async () => {
  const p = await openPage(FILE, { width: 1366, height: 768 });
  try {
    await drop(p, [['evil.xml', TRIO.replaceAll('"P3"', '"__proto__"')]]); await ready(p); await p.eval(spot('0:16')); await p.eval('document.getElementById("figure-input").value = "7"'); await p.click('figure-ok'); await redrawn(p, '0:16', 'Bar 1, B: figure 7, corrected');
    assert.equal(await p.eval('Object.keys(Object.prototype).length'), 0); await p.click('import-cancel'); assert.equal(await text(p, '#import-cancel'), 'Really discard?'); await p.click('import-cancel');
    // bar 3 has only two quarters: at the head of an excerpt it stands behind rests, and its correction moves with it
    const short = musicXml({ title: 'Short', composer: 'D', parts: [['Violino', 'G', 'D5:16 | B4:16 | C5:8 | B4:16 | D5:16'], ['Organo', 'F', 'G3:16 | G3:16:6 | C3:4 D3:4:6 | G2:16 | G2:16']] });
    await drop(p, [['short.xml', short]]); await ready(p); await p.eval(spot('2:16')); await p.eval('document.getElementById("figure-input").value = "6 4"'); await p.click('figure-ok'); await redrawn(p, '2:16', 'Bar 3, D: figure 6 4, corrected');
    await set(p, 'import-from', '2'); await redrawn(p, '0:48', 'Bar 3, D: figure 6 4, corrected'); assert.doesNotMatch(await text(p, '#import-remarks'), /figure/); await p.eval(spot('0:32')); await p.eval('document.getElementById("figure-input").value = "7"'); await p.click('figure-ok'); await redrawn(p, '0:32', 'Bar 3, C: figure 7, corrected');
    await set(p, 'import-from', '0'); await redrawn(p, '2:0', 'Bar 3, C: figure 7, corrected'); await p.click('import-cancel'); await p.click('import-cancel');
    // two files of one title; what the file says about bars outside the excerpt
    const long = PLAIN('Movement', { composer: 'X' }).replaceAll('<measure number="4">', '<measure number="4"><note><grace/><pitch><step>A</step><octave>4</octave></pitch><type>eighth</type></note>');
    await drop(p, [['a.xml', long], ['b.xml', long]]); await ready(p); assert.match(await text(p, '#import-files'), /X, a\.xml[^]*X, b\.xml/); assert.match(await text(p, '#import-remarks'), /3 grace notes/); assert.equal(await p.eval('document.getElementById("import-rest").hidden'), true);
    await set(p, 'import-to', '2'); await wait(300); assert.match(await text(p, '#import-rest'), /^About the rest of the file3 grace notes/); assert.equal(await p.eval('document.getElementById("import-rest").hidden'), false); assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
test('while pieces are made nothing can be changed, and files that arrive then are read afterwards; long titles; the chosen file is in sight', async () => {
  const p = await openPage(FILE, { width: 1366, height: 768 }), title = 'Sonata in G major for two violins and violone or cembalo, from the third book, the slow movement, in the old manner, no. 3'.slice(0, 120);
  try {
    assert.equal(title.length, 120); await drop(p, [...Array.from({ length: 9 }, (_, i) => [`bad${i}.pdf`, '%PDF-1']), ['good.xml', PLAIN(title, { composer: 'X' })], ['two.xml', PLAIN('Two', { composer: 'X' })]]); await ready(p);
    assert.equal(await p.eval('(() => { const b = document.querySelector("#import-files [aria-pressed=true]").getBoundingClientRect(), l = document.getElementById("import-files").getBoundingClientRect(); return b.top >= l.top && b.bottom <= l.bottom; })()'), true);
    const during = JSON.parse(await p.eval(`(() => { document.getElementById('import-go').click(); void partimento.importer.take(${files([['late.xml', PLAIN('Late', { composer: 'X' })]])}); return JSON.stringify([document.querySelector('.import-details').inert, document.getElementById('import-more').disabled, document.getElementById('import-status').textContent]); })()`));
    assert.deepEqual(during, [true, true, 'These files are read when the import is finished.']);
    await p.until('document.getElementById("import-dialog").open && document.getElementById("import-title").value === "Late"'); await ready(p); assert.equal(await p.eval('document.querySelector(".import-details").inert'), false); await p.click('import-go'); await closed(p);
    const kept = JSON.parse(await p.eval('localStorage.getItem("partimento-trainer/pieces/v1")')); assert.deepEqual(kept.map((x) => x.name).sort(), ['Late', title, 'Two']); assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

/** Every text and label on the page outside the score and the reader's own words, as the program wrote it. */
const WORDS = `(() => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (n) => n.nodeType === 1 && n.matches('script, style, .sheet, [translate=no]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT); for (let n; (n = w.nextNode());) { if (n.nodeType === 3) out.push(n.data.trim()); else for (const a of ['title', 'aria-label', 'placeholder', 'label']) if (n.hasAttribute(a) && !n.matches('.sheet-cover') && (a !== 'label' || n.tagName === 'OPTGROUP')) out.push(n.getAttribute(a)); } return JSON.stringify(out.filter(Boolean)); })()`;
test('everything about the import has German, and fits on a phone', async () => {
  const say = translator(de), missing = new Set(), look = async (p) => { for (const t of JSON.parse(await p.eval(WORDS))) { const left = []; say(t, left); if (left.length) missing.add(t); } };
  const p = await openPage(FILE, { width: 1366, height: 900 });
  try {
    await shelf(p); await look(p); await drop(p, [['notes.txt', 'hello'], ['one.xml', PLAIN('Eins')], ['two.xml', PLAIN('Zwei')]]); await ready(p); await look(p);
    await p.eval(spot('0:16')); await p.eval('document.getElementById("figure-input").value = "q"'); await p.click('figure-ok'); await look(p); await p.eval('document.getElementById("figure-input").value = "6"'); await p.click('figure-ok'); await wait(600); await look(p); await p.click('import-go'); await wait(100); await look(p); await p.click('import-unknown'); await p.click('import-composer-all');
    await set(p, 'import-folder', 'new'); await set(p, 'import-folder-new', 'Ordner', 'input'); await p.click('import-go'); await closed(p); await look(p); await p.eval('document.querySelector("#pieces-page .piece > button").click()'); await drawn(p); await wait(300); await look(p); await set(p, 'voicing', '1'); await wait(300); await look(p);
    assert.deepEqual([...missing], []); assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
  const q = await openPage(FILE, { width: 390, height: 844, touch: true, language: 'de-DE' });
  const fits = async (where) => assert.ok(await q.eval('document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("#import-dialog, .import-body, .import-foot, .figure-editor")].every((e) => e.scrollWidth <= e.clientWidth + 1)'), where);
  try {
    await shelf(q); await drop(q, [['eins.xml', PLAIN('Eins')], ['trio.xml', TRIO]]); await ready(q); await wait(300); await fits('dialog'); await q.shot('import-phone');
    assert.match(await q.eval('document.getElementById("import-dialog").innerText'), /Noten importieren[\s\S]*Komponist fehlt[\s\S]*Die Datei nennt keinen Komponisten/);
    await q.eval(spot('0:48')); await wait(300); await fits('editor'); await q.shot('import-phone-figure'); await escape(q); await q.click('import-unknown'); await q.click('import-go'); await closed(q); await fits('shelf'); await q.shot('import-phone-shelf');
    await q.eval('document.querySelector("#pieces-page .piece > button").click()'); await drawn(q); await fits('practice'); assert.match(await q.eval('document.querySelector(".exercise-sub").innerText'), /Bezifferung .*Oberstimmen: Vorschlag/); assert.match(await text(q, '#exercise-title'), /G-Dur$/); assert.deepEqual(q.problems, []);
  } finally { await q.close(); }
});
