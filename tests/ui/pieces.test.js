// The page with historical pieces in a real browser: open, learn, transpose, reload, drill.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, wait } from './browser.mjs';
import { BACH } from '../../src/library/bach.js';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href;
const drawn = (p) => p.until('document.body.dataset.page==="practice" && !document.body.classList.contains("busy") && document.querySelectorAll(".sheet g.note").length>0');
const title = (p) => p.eval('document.getElementById("exercise-title").textContent');

test('a Fenaroli piece can be opened, marked, moved, kept over a reload and drilled', async () => {
  const p = await openPage(FILE, { width: 1366, height: 950 });
  try {
    await p.click('tab-pieces');
    const shown = () => p.eval('document.querySelectorAll("#pieces-page .piece").length');
    assert.equal(await shown(), 16); assert.match(await p.eval('document.getElementById("library-found").textContent'), /^183 pieces/);
    await p.click('learned-1-3');
    assert.match(await p.eval('document.querySelector("#pieces-page section[aria-label=\'Fenaroli, Book 1\']").textContent'), /1 of 16 learned/);
    await p.click('piece-1-3'); await drawn(p);
    assert.equal(await title(p), 'Fenaroli, Book 1, No. 3, A major');
    assert.match(await p.eval('document.querySelector(".exercise-sub").textContent'), /Upper voices: suggestion/);
    await p.click('next-key'); await wait(400); await drawn(p);
    const moved = await title(p);
    assert.match(moved, /^Fenaroli, Book 1, No. 3, /); assert.notEqual(moved, 'Fenaroli, Book 1, No. 3, A major');
    await wait(400); await p.eval('location.reload()'); await wait(800); await drawn(p);
    assert.equal(await title(p), moved);
    await p.click('new-variant'); await wait(400); await drawn(p);
    assert.equal(await title(p), 'Fenaroli, Book 1, No. 4, A minor');
    await p.click('drill-patterns'); await wait(300); await drawn(p);
    assert.equal(await p.eval('document.getElementById("new-variant").textContent'), 'New variant');
    assert.match(await p.eval('document.querySelector(".exercise-sub").textContent'), /Drills /);
    assert.equal(await title(p), 'A minor');
    await p.click('tab-pieces');
    assert.equal(await p.eval('document.getElementById("learned-1-3").checked'), true);
    await p.click('book-handel'); await p.click('piece-handel-4'); await drawn(p);
    assert.equal(await title(p), 'Handel, Exercise 4, D minor');
    await p.click('tab-pieces');
    // a link from somebody else leaves the marks alone
    assert.ok(!/learned/.test(await p.eval('atob(location.hash.slice(3).replaceAll("-", "+").replaceAll("_", "/"))')));
    // the list on a small screen
    await p.size(390, 844); await wait(300);
    assert.ok(await p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth') <= 0, 'list at 390 px');
    await p.shot('pieces-small');
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('the shelf is searched by words and tags', async () => {
  const p = await openPage(FILE, { width: 1366, height: 950 });
  try {
    await p.click('tab-pieces');
    const ids = async () => JSON.parse(await p.eval('JSON.stringify([...document.querySelectorAll("#pieces-page .piece > button")].map((b) => b.id))'));
    const type = (text) => p.eval(`(() => { const s = document.getElementById('library-search'); s.value = ${JSON.stringify(text)}; s.dispatchEvent(new Event('input')); })()`);
    await type('handel d minor'); const handel = await ids();
    assert.ok(handel.length && handel.every((id) => id.startsWith('piece-handel-')), handel.join());
    await type('#romanesca'); assert.equal((await ids()).length, 5);
    await type('A♭ major #figured nothing-of-the-kind'); assert.deepEqual(await ids(), []);
    assert.match(await p.eval('document.querySelector(".nothing").textContent'), /Nothing on the shelf/);
    await type(''); await p.click('tag-minor'); await p.click('tag-3-4');
    assert.deepEqual((await ids()).sort(), ['piece-2-12', 'piece-melody-komm-suesser-tod', 'piece-melody-op64-2'].sort());
    await p.click('library-clear'); await p.click('book-fenaroli-4'); assert.equal((await ids()).length, 40);
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('a composed exercise is kept note by note, with name, tags and figuration, and comes back after a reload', async () => {
  const p = await openPage(FILE, { width: 1366, height: 950 });
  const field = (id, text) => p.eval(`document.getElementById('${id}').value = ${JSON.stringify(text)}`), notes = () => p.eval('JSON.stringify(window.partimento.practice.exercise.notes)');
  try {
    await p.click('tab-practice'); await drawn(p);
    await p.click('figure-alberti'); await p.click('figure-trill'); await p.click('figure-passing'); await wait(300); await p.click('next-key'); await wait(500); await drawn(p);
    const before = await notes(), choice = await p.eval('partimento.state.view.figuration'); assert.deepEqual(choice.patterns, ['alberti', 'trill', 'passing']);
    await p.click('save-piece'); await field('save-name', 'Morning <b>study</b>'); await field('save-tags', 'Warm-up, #left hand'); await p.click('save-new'); await wait(500);
    assert.match(await title(p), /^Morning <b>study<\/b>, /);
    await p.click('figure-none'); await wait(200); await p.click('new-variant'); await wait(400); await drawn(p);
    assert.notEqual(await notes(), before); assert.doesNotMatch(await title(p), /Morning/);
    await p.eval('location.reload()'); await wait(800); await drawn(p);
    await p.click('tab-pieces'); await p.click('book-own');
    const card = 'document.querySelector("#pieces-page .piece > button")';
    assert.match(await p.eval(`${card}.textContent`), /Morning <b>study/); assert.equal(await p.eval(`${card}.querySelectorAll("b b").length`), 0);
    await p.click('tag-warm-up'); assert.equal(await p.eval('document.querySelectorAll("#pieces-page .piece").length'), 1); await p.shot('own-shelf');
    await p.eval(`${card}.click()`); await wait(500); await drawn(p);
    assert.equal(await notes(), before);
    await p.eval('location.reload()'); await wait(900); await drawn(p);
    assert.equal(await notes(), before); assert.deepEqual(await p.eval('partimento.state.view.figuration'), choice); assert.match(await title(p), /^Morning/);
    assert.ok(!/"saved"/.test(await p.eval('atob(location.hash.slice(3).replaceAll("-", "+").replaceAll("_", "/"))')), 'links do not point to a private shelf');
    // the same piece saved again stays one piece
    await p.click('save-piece'); await field('save-name', 'Evening'); await p.click('save-again'); await wait(400);
    await p.click('tab-pieces'); await p.click('book-own'); assert.equal(await p.eval('document.querySelectorAll("#pieces-page .piece").length'), 1);
    const remove = 'document.querySelector("[id^=remove-]")';
    await p.eval(`${remove}.click()`); assert.equal(await p.eval(`${remove}.textContent`), 'Really remove?'); await p.eval(`${remove}.click()`);
    assert.equal(await p.eval('document.querySelectorAll("#pieces-page .piece").length'), 0);
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('a rule of the octave: compared, opened, changed to another composer, kept over a reload', async () => {
  const p = await openPage(FILE, { width: 1366, height: 950 });
  const set = (id, v) => p.eval(`(() => { const s = document.getElementById('${id}'); s.value = '${v}'; s.dispatchEvent(new Event('change')); })()`);
  try {
    await p.click('tab-pieces'); await p.click('book-octave');
    assert.equal(await p.eval('document.querySelectorAll("#octave-table tbody tr").length'), 13); assert.equal(await p.eval('document.querySelectorAll("#pieces-page .piece").length'), 13);
    await p.click('octave-scale-minor'); await p.click('octave-direction-down'); assert.match(await p.eval('document.querySelector("#octave-table caption").textContent'), /falling scale in minor/);
    await p.click('compare-beethoven'); await drawn(p);
    assert.equal(await title(p), 'Rule of the octave: Beethoven, A minor'); assert.match(await p.eval('document.querySelector(".exercise-sub").textContent'), /^Storm, Allegro con brio\. .*not a rule by the composer/);
    assert.equal(await p.eval('document.querySelector("#practice-view-realisation input:checked").value'), 'full', 'a setting opens with its left hand');
    await p.click('next-key'); await wait(400); await set('octave-composer', 'heinichen'); await wait(400); await drawn(p);
    assert.equal(await title(p), 'Rule of the octave: Heinichen, E minor'); assert.match(await p.eval('document.querySelector(".exercise-sub").textContent'), /follow the source, the setting is ours/);
    assert.equal(await p.eval('document.querySelector("#voicing option:checked").textContent'), 'Full-voiced accompaniment'); const thick = await p.eval('document.querySelectorAll(".sheet g.note").length');
    await set('voicing', '1'); await wait(500); await drawn(p); assert.ok(await p.eval('document.querySelectorAll(".sheet g.note").length') < thick); assert.match(await p.eval('document.querySelector(".exercise-sub").textContent'), /from the source/);
    await set('voicing', '0'); await wait(500); await drawn(p);
    await set('octave-way', 'both'); await wait(300); await p.click('new-variant'); await wait(400); await drawn(p);
    assert.equal(await title(p), 'Rule of the octave: J. S. Bach, E minor'); assert.equal(await p.eval('document.getElementById("drill-patterns").hidden'), true);
    await wait(400); await p.eval('location.reload()'); await wait(800); await drawn(p);
    assert.equal(await title(p), 'Rule of the octave: J. S. Bach, E minor'); assert.equal(await p.eval('document.getElementById("octave-way").value'), 'both');
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('a melody appears alone, and its harmony only when asked for', async () => {
  const p = await openPage(FILE, { width: 1366, height: 950 });
  const notes = () => p.eval('document.querySelectorAll(".sheet g.note").length'), checked = () => p.eval('document.querySelector("#practice-view-realisation input:checked").value');
  try {
    await p.click('tab-practice'); await drawn(p); assert.equal(await checked(), 'full', 'a slow movement opens with all its voices'); const usual = 'guide'; // a partimento opens with the upper voice
    await p.click('tab-pieces'); await p.click('book-melody'); assert.equal(await p.eval('document.querySelectorAll("#pieces-page .piece").length'), 17);
    await p.click('piece-melody-st-anne'); await p.until('document.querySelector("#exercise-title").textContent.startsWith("St. Anne")'); await wait(500); await drawn(p);
    assert.equal(await notes(), 28); assert.equal(await p.eval('document.querySelectorAll(".sheet .harm, .sheet .verse").length'), 0);
    await p.click('step-next'); await p.click('step-next'); assert.equal(await p.eval('document.getElementById("now-figure").textContent + document.getElementById("now-degree").textContent + document.getElementById("now-hint").textContent'), '');
    await p.click('practice-view-realisation-guide'); await wait(500); assert.equal(await notes(), 56);
    await p.click('practice-view-realisation-full'); await wait(500); assert.ok(await notes() > 100); assert.match(await p.eval('document.getElementById("now-hint").textContent'), /The melody has its/);
    assert.equal(await p.eval('document.querySelectorAll("#voicing option").length'), 4); assert.equal(await p.eval('document.getElementById("figuration").hidden'), true);
    await p.click('tab-pieces'); await p.click('book-fenaroli-1'); await p.click('piece-1-1'); await wait(400); await drawn(p);
    assert.equal(await checked(), usual); assert.equal(await p.eval('document.getElementById("figuration").hidden'), false);
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('a romantic tune names composer and work, and compares with the composer', async () => {
  const p = await openPage(FILE, { width: 1366, height: 950 });
  const text = (q) => p.eval(`document.querySelector(${JSON.stringify(q)}).textContent`);
  try {
    await p.click('tab-pieces'); await p.click('book-romantic');
    assert.deepEqual(await p.eval('[...document.querySelectorAll("#book-pages h3")].map((x) => x.textContent)'), ['Chopin', 'Mendelssohn', 'Schumann']);
    assert.match(await text('#piece-melody-op28-7'), /Prelude in A major.*op\. 28 no\. 7/);
    await p.click('piece-melody-op28-7'); await p.until('document.querySelector("#exercise-title").textContent.startsWith("Prelude in A")'); await wait(500); await drawn(p);
    assert.match(await text('.exercise-sub'), /^Chopin, op\. 28 no\. 7\./);
    assert.deepEqual(await p.eval('[...document.querySelectorAll("#voicing option")].map((x) => x.textContent)'), ['With sevenths', 'Triads and sixth chords', 'With applied dominants', 'With borrowed and altered chords', "Chopin's own"]);
    await p.click('practice-view-realisation-full'); await p.eval('{ const v = document.getElementById("voicing"); v.value = "4"; v.dispatchEvent(new Event("change", { bubbles: true })); }'); await wait(600); await drawn(p);
    assert.match(await p.eval('document.body.textContent'), /Chopin's own bass and chords, not checked/);
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
test('a Bach melody: the tune alone, then what Bach wrote as the first solution', async () => {
  const p = await openPage(FILE, { width: 1366, height: 950 });
  const notes = () => p.eval('document.querySelectorAll(".sheet g.note").length'), text = (sel) => p.eval(`document.querySelector(${JSON.stringify(sel)}).textContent`);
  try {
    await p.click('home-bach'); assert.equal(await p.eval('document.querySelectorAll("#pieces-page .piece").length'), BACH.length); await p.shot('bach-book');
    await p.click('piece-melody-o-haupt'); await p.until('document.querySelector("#exercise-title").textContent.startsWith("O Haupt")'); await wait(500); await drawn(p);
    const alone = await notes(); assert.equal(alone, BACH.find((h) => h.id === 'o-haupt').S.split(' ').length); await p.shot('bach-alone');
    assert.match(await text('.exercise-sub'), /The solution is Bach's, BWV 244\/54/); assert.equal(await text('#voicing option:checked'), 'What Bach wrote');
    await p.click('practice-view-realisation-full'); await wait(500); assert.ok(await notes() > 3 * alone); await p.shot('bach-solution');
    await p.click('new-variant'); await wait(500); await drawn(p); assert.match(await text('.exercise-sub'), /The solution is Bach's/);
    for (const id of ['air', 'komm-suesser-tod', 'largo-doppelkonzert', 'wachet-auf']) {
      await p.click('tab-pieces'); await p.click('book-bach'); await p.click(`piece-melody-${id}`); await wait(700); await drawn(p);
      await p.click('practice-view-realisation-full'); await wait(500); await p.shot(`bach-${id}`); assert.ok(await notes() > 60, id);
    }
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
