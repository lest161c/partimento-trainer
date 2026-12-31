// The language switch in a real browser. Needs a build.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { openPage, wait } from './browser.mjs';

const URL_ = `file://${fileURLToPath(new URL('../../dist/partimento-trainer.html', import.meta.url))}`;
const words = (page) => page.eval('document.body.innerText');
const choose = (page, id) => page.eval(`(() => { const s = document.getElementById('ui-language'); s.value = '${id}'; s.dispatchEvent(new Event('change')); })()`);
const drawn = (page) => page.until('document.body.dataset.page === "practice" && !document.body.classList.contains("busy") && document.querySelectorAll(".sheet g.note").length > 0');

test('a German browser gets German, and the switch goes there and back', async () => {
  const page = await openPage(URL_, { language: 'de-DE' });
  try {
    assert.equal(await page.eval('document.documentElement.lang'), 'de'); assert.match(await words(page), /Was möchtest du üben\?/);
    await page.click('random-composition'); await drawn(page); await wait(200);
    const german = await words(page); assert.match(german, /Neue Variante/); assert.doesNotMatch(german, /\b(cadence|suspension|bars|major|minor|Checked)\b/);
    await choose(page, 'en'); await wait(100);
    const english = await words(page); assert.match(english, /New variant/); assert.doesNotMatch(english, /Neue Variante|-Dur|-Moll|Takte/);
    assert.equal(await page.eval('document.documentElement.lang'), 'en');
    await page.goto(URL_); await wait(300); assert.equal(await page.eval('document.documentElement.lang'), 'en', 'the choice is kept');
    assert.deepEqual(page.problems, []);
  } finally { await page.close(); }
});
test('B is H in pictures, letters of a form stay, and the library understands German words', async () => {
  const page = await openPage(URL_, { language: 'de-DE' });
  try {
    await page.click('tab-settings'); await wait(150);
    const circle = JSON.parse(await page.eval('JSON.stringify([...document.querySelectorAll(".circle text")].map((t) => t.textContent))'));
    assert.ok(circle.includes('H') && circle.includes('B') && circle.includes('h') && !circle.includes('B♭'), circle.join(' '));
    await page.click('tab-pieces');
    const search = async (w) => { await page.eval(`(() => { const s = document.getElementById('library-search'); s.value = ${JSON.stringify(w)}; s.dispatchEvent(new Event('input')); })()`); await wait(100); return parseInt(await page.eval('document.getElementById("library-found").textContent'), 10); };
    const moll = await search('g-moll'); assert.ok(moll > 3, `g-moll ${moll}`); assert.ok(await search('g minor') >= moll);
    assert.ok(await search('händel') >= 20); assert.ok(await search('#kadenz') > 10); assert.deepEqual(page.problems, []);
  } finally { await page.close(); }
});
test('a Bach melody is German throughout', async () => {
  const page = await openPage(URL_, { width: 1366, height: 950, language: 'de-DE' });
  try {
    await page.click('home-bach'); await wait(200); assert.match(await words(page), /Bachs Melodien[\s\S]*Choräle aus den Passionen/); await page.shot('bach-book-de');
    await page.click('piece-melody-o-haupt'); await page.until('document.querySelector("#exercise-title").textContent.startsWith("O Haupt")'); await drawn(page); await wait(300);
    const german = await words(page); assert.match(german, /Die Lösung ist von Bach, BWV 244\/54/); assert.match(german, /Was Bach schrieb/); assert.doesNotMatch(german, /\b(solution|wrote|major|bars)\b/);
    assert.deepEqual(page.problems, []);
  } finally { await page.close(); }
});
test('the header fits on phones in both languages', async () => {
  const page = await openPage(URL_, { width: 390, height: 800, touch: true, language: 'de-DE' });
  try {
    for (const id of ['de', 'en']) { await choose(page, id); for (const w of [375, 390, 481, 768, 1024]) { await page.size(w, 800); assert.ok(await page.eval('document.documentElement.scrollWidth <= innerWidth'), `${id} ${w}`); } }
  } finally { await page.close(); }
});
