// Drawing a combination, the book of recipes, the button for a random piece, everything ticked. In a real browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, wait } from './browser.mjs';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href;
const drawn = (p) => p.until('document.body.dataset.page === "practice" && !document.body.classList.contains("busy") && document.querySelectorAll("#practice-page .sheet g.note").length > 0');
const S = 'partimento.state.settings', LOST = 'partimento.practice.exercise.plan.dropped.filter((d) => !d.startsWith("relaxed")).length';

test('combinations: draw, recipes, random piece, everything ticked', { timeout: 200000 }, async () => {
  const p = await openPage(FILE, { width: 1280, height: 900 });
  try {
    // the name, with its capital
    assert.match(await p.eval('document.title'), /^Practica Partimenti.*partimento trainer/); assert.equal(await p.eval('document.querySelector("h1.title").getAttribute("aria-label")'), 'Practica Partimenti');
    assert.match(await p.eval('getComputedStyle(document.querySelector(".initial")).backgroundImage'), /svg/);
    // straight to music, twice something else
    await p.click('random-composition'); await drawn(p); const one = await p.eval(`JSON.stringify(${S})`); assert.equal(await p.eval(LOST), 0);
    await wait(300); await p.click('random-composition'); await wait(300); await drawn(p); assert.notEqual(await p.eval(`JSON.stringify(${S})`), one);
    // filtered draw on the Compose page
    await p.click('tab-settings'); await p.click('draw-language-romantic'); await p.click('draw-category-keys'); await p.click('draw-combination');
    assert.equal(await p.eval(`${S}.language`), 'romantic'); assert.ok(await p.eval(`${S}.modulation.enabled`));
    assert.match(await p.eval('document.getElementById("idea").textContent'), /Opens.*Closes.*Then try/); assert.notEqual(await p.eval('document.getElementById("preset").value'), 'custom');
    await p.click('draw-language-impressionist'); assert.ok(await p.eval('document.getElementById("draw-category-schema").closest("label").hidden'));
    // the hand stays the same hand
    await p.eval('(() => { const s = document.getElementById("hand-span"); s.value = "octave"; s.dispatchEvent(new Event("change")); })()'); await p.click('draw-combination'); assert.equal(await p.eval(`${S}.texture.handSpan`), 'octave');
    // everything ticked: a pool, no complaint
    await p.click('blocks-all'); assert.match(await p.eval('document.getElementById("summary").textContent'), /Draws a few of your \d+ blocks/); assert.equal(await p.eval('document.getElementById("issues").textContent'), '');
    await p.click('new-exercise'); await drawn(p); assert.equal(await p.eval(LOST), 0);
    // the book: filter, lay out, compose
    await p.click('tab-home'); await p.click('home-combi'); const all = await p.eval('document.querySelectorAll(".recipe").length');
    await p.click('combi-suspension'); const some = await p.eval('document.querySelectorAll(".recipe").length'); assert.ok(some > 3 && some < all);
    await p.click('combi-any'); await p.click('lay-ren_folia_var'); assert.equal(await p.eval('document.body.dataset.page'), 'settings'); assert.equal(await p.eval(`${S}.genre`), 'folia'); assert.equal(await p.eval('document.getElementById("preset").value'), 'ren_folia_var');
    await p.click('tab-pieces'); await p.click('try-suspensions'); await drawn(p); assert.ok(await p.eval(`${S}.blocks.some((b) => b.id === "sus_43")`));
    // the search finds them as well
    await p.click('tab-pieces'); await p.eval('(() => { const s = document.getElementById("library-search"); s.value = "#combination folia"; s.dispatchEvent(new Event("input")); })()'); assert.ok(await p.eval('Boolean(document.getElementById("piece-combi-ren_folia_var"))'));
    for (const w of [360, 768]) { await p.size(w, 800); for (const t of ['home', 'settings', 'pieces']) { await p.click(`tab-${t}`); assert.ok(await p.eval('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), `${t} ${w}`); } }
    // a romantic combination is heard on the piano with all its voices; a partimento afterwards does not show its solution
    const look = () => p.eval('JSON.stringify([partimento.state.view.sound, partimento.state.view.realisation])'), ready = 'document.body.dataset.page === "practice" && !document.body.classList.contains("busy")';
    await p.eval('(() => { const v = partimento.state.view; delete v.before; v.sound = "plucked"; v.realisation = "guide"; })()');
    await p.click('tab-settings'); await p.click('draw-language-romantic'); await p.click('draw-combination'); assert.equal(await look(), '["piano","full"]');
    await p.click('generate'); await p.until(ready); assert.equal(await look(), '["piano","full"]');
    await p.click('tab-pieces'); await p.eval('(() => { const s = document.getElementById("library-search"); s.value = ""; s.dispatchEvent(new Event("input")); })()'); await p.click('book-fenaroli-1'); await p.click('piece-1-3'); await p.until(ready); assert.equal(await look(), '["plucked","guide"]');
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
