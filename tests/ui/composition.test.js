// The order of the Compose page in a real browser: the list at the side, folding, the search, warnings in folded sections, narrow windows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, wait } from './browser.mjs';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href;
const json = async (p, code) => JSON.parse(await p.eval(`JSON.stringify(${code})`));
const look = async (p, q) => { await p.eval(`(() => { const s = document.getElementById('settings-search'); s.focus(); s.value = ${JSON.stringify(q)}; s.dispatchEvent(new Event('input')); })()`); await wait(60); };
/** What can be seen: cards, chips and so on that take up room and are not folded away. */
const seen = (p, selector) => json(p, `[...document.querySelectorAll(${JSON.stringify(`#settings-page ${selector}`)})].filter((n) => n.checkVisibility()).map((n) => n.id || n.querySelector('input')?.id)`);
const current = (p) => p.eval('document.querySelector("#sections-list [aria-current]")?.id');
const open = (p, id) => p.eval(`document.getElementById('fold-${id}').getAttribute('aria-expanded') === 'true' && !document.getElementById('body-${id}').hidden`);
const text = (p, id) => p.eval(`document.getElementById(${JSON.stringify(id)}).innerText`);
const still = async (p) => { for (let was = -1, n = 0; n < 60; n++) { const y = await p.eval('scrollY'); if (y === was) return; was = y; await wait(120); } };
/** Distance of a section from the lower edge of what covers the page at the top, and whether its heading lies above the compose bar. */
const place = (p, id) => json(p, `(() => { const side = document.getElementById('sections'), flat = innerWidth <= 960 ? side.offsetHeight : 0, r = document.getElementById('fold-${id}').getBoundingClientRect(); return { below: r.top - document.querySelector('.top').offsetHeight - flat, above: document.querySelector('.compose-bar').getBoundingClientRect().top - r.bottom }; })()`);
const IDS = ['language', 'genre', 'ideas', 'key', 'time', 'form', 'blocks', 'ways', 'style', 'hands', 'ornaments', 'shown', 'seed'];

test('the Compose page: sections, side list, folding, warnings', { timeout: 120000 }, async (t) => {
  const p = await openPage(FILE);
  try {
    await p.click('tab-settings'); await wait(200);
    await t.test('what matters first is open, the rest says what is set', async () => {
      assert.deepEqual(await json(p, '[...document.querySelectorAll(".part")].map((x) => x.id.slice(8))'), IDS); assert.deepEqual(await json(p, '[...document.querySelectorAll("#sections-list button:not(.quiet)")].map((x) => x.id.slice(3))'), IDS);
      for (const id of IDS) assert.equal(await open(p, id), ['language', 'genre', 'key', 'time'].includes(id), id);
      assert.equal(await text(p, 'status-form'), 'Slow sonata movement'); assert.match(await text(p, 'status-seed'), /^Seed \d+$/); assert.equal(await text(p, 'status-blocks'), 'Not used in a slow sonata movement');
      assert.ok((await place(p, 'language')).above > 0, 'Compose is in reach and the first choice in view'); assert.equal(await current(p), 'to-language');
    });
    await t.test('at the end of the page the list and the search stay where they are', async () => {
      for (const [w, h] of [[1366, 768], [1280, 720], [1366, 600], [1024, 768]]) for (const all of [false, true]) {
        await p.size(w, h); if (all) await p.click('fold-all'); await p.eval('scrollTo({ top: 0, behavior: "instant" })'); await wait(80); const top = () => json(p, '[document.getElementById("settings-search").getBoundingClientRect().top, document.querySelector(".side-search").getBoundingClientRect().top]');
        const before = await top(); await p.eval('scrollTo({ top: 1e6, behavior: "instant" })'); await wait(120); assert.deepEqual(await top(), before, `${w}x${h}`); assert.equal(await current(p), 'to-seed');
        assert.ok(await p.eval('(() => { const a = document.getElementById("to-seed").getBoundingClientRect(); return a.top >= document.querySelector(".side-search").getBoundingClientRect().bottom && a.bottom <= document.querySelector(".compose-bar").getBoundingClientRect().top; })()'), `the present entry is in view at ${w}x${h}`);
        await p.eval('scrollTo({ top: 0, behavior: "instant" })'); await wait(120); assert.ok(await p.eval('document.getElementById("to-language").getBoundingClientRect().top >= document.querySelector(".side-search").getBoundingClientRect().bottom'), `also at the top, ${w}x${h}`);
        if (all) await p.click('fold-all');
      }
      await p.size(1366, 768); await p.eval('localStorage.removeItem("partimento-trainer/sections"); location.reload()'); await wait(600); await p.until('document.body.dataset.page === "settings"'); await wait(150);
    });
    await t.test('the list follows the reader, down to the last short section and back', async () => {
      const way = [], max = await p.eval('document.documentElement.scrollHeight - innerHeight');
      for (let y = 0; y <= max + 60; y += 20) { await p.eval(`new Promise((done) => { scrollTo(0, ${y}); requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))); })`); way.push((await current(p)).slice(3)); }
      const order = way.filter((id, i) => id !== way[i - 1]); assert.deepEqual(order, IDS, 'each section has its turn, in order');
      assert.equal(await p.eval('document.querySelectorAll("#sections-list [aria-current]").length'), 1);
      await p.eval('scrollTo(0, 0)'); await wait(80); assert.equal(await current(p), 'to-language');
    });
    await t.test('a click jumps there, unfolds, marks and takes the focus along', async () => {
      for (const id of ['blocks', 'seed', 'form', 'hands', 'language']) {
        await p.click(`to-${id}`); await still(p); assert.ok(await open(p, id)); assert.equal(await current(p), `to-${id}`, id); assert.equal(await p.eval('document.activeElement.id'), `fold-${id}`);
        const { below, above } = await place(p, id); assert.ok(below >= 0 && above >= 0, `${id} is not covered: ${below} ${above}`);
        if (['blocks', 'form'].includes(id)) assert.ok(below < 40, `${id} stands at the top: ${below}`);
      }
      await p.click('to-key'); await still(p); assert.equal(await current(p), 'to-key'); await p.eval('scrollTo(0, 0)'); await wait(100); assert.equal(await current(p), 'to-language', 'moving on lets go');
    });
    await t.test('folding works with the keyboard and is remembered', async () => {
      await p.eval('document.getElementById("fold-key").focus()'); await p.press('Enter', 'Enter', '\r'); assert.ok(!await open(p, 'key')); assert.match(await text(p, 'status-key'), /(major|minor), finds its own keys$/);
      await p.eval('location.reload()'); await wait(600); await p.until('document.body.dataset.page === "settings"'); await wait(150);
      assert.ok(!await open(p, 'key')); assert.ok(await open(p, 'blocks'));
      await p.click('fold-all'); for (const id of IDS) assert.ok(await open(p, id), id); await p.click('fold-all'); for (const id of IDS) assert.ok(!await open(p, id), id);
    });
    await t.test('folding all keeps the reader at the section they were in', async () => {
      await p.click('fold-all'); await p.click('to-blocks'); await still(p); await p.eval('scrollBy({ top: 1500, behavior: "instant" })'); await wait(100); assert.equal(await current(p), 'to-blocks');
      await p.click('fold-all'); await still(p); assert.ok(!await open(p, 'blocks')); assert.equal(await current(p), 'to-blocks'); const { below, above } = await place(p, 'blocks'); assert.ok(below >= 0 && above >= 0, `${below} ${above}`);
    });
    await t.test('the folded line and the line above the cards count alike', async () => {
      await p.click('genre-none'); await p.click('blocks-none'); await p.click('block-sch_prinner'); await p.click('blocks-all'); await wait(60);
      const n = +/^(\d+) to draw from/.exec(await p.eval('document.getElementById("block-count").textContent'))[1], more = +/ and (\d+) more$/.exec(await text(p, 'status-blocks'))[1]; assert.equal(more + 3, n); await p.click('blocks-none'); await p.click('genre-minuet');
    });
    await t.test('controls in folded sections still work, and the line says so', async () => {
      await p.click('genre-none'); await p.click('form-rondo'); assert.equal(await text(p, 'status-form'), 'Rondo'); await p.click('style-galant'); assert.match(await text(p, 'status-style'), /^Galant solfeggio, difficulty \d of 5$/);
      await p.click('view-realisation-full'); await wait(40); assert.match(await text(p, 'status-shown'), /^Realisation: shown\. Sound: /);
    });
    await t.test('a warning in a folded section is seen beside its name and in the list', async () => {
      await p.click('blocks-none'); await wait(60);
      assert.ok(!await open(p, 'blocks')); assert.match(await p.eval('document.querySelector("#section-blocks .part-warning").innerText'), /No building block selected/); assert.ok(await p.eval('document.querySelector("#to-blocks .side-mark").checkVisibility()')); assert.ok(await p.eval('document.querySelector("#to-seed .side-mark").hidden'));
      await p.click('block-sch_prinner'); await wait(60); assert.ok(await p.eval('document.querySelector("#to-blocks .side-mark").hidden')); assert.equal(await p.eval('document.querySelector("#section-blocks .part-warning").textContent'), ''); assert.equal(await text(p, 'status-blocks'), 'Prinner');
    });
    await t.test('the browser can find what is folded', async () => { await p.eval('document.getElementById("body-hands").dispatchEvent(new Event("beforematch"))'); assert.ok(await open(p, 'hands')); });
    await t.test('a motet brings its own choices, and Form leads to them', async () => {
      await p.click('genre-none'); await p.click('fold-genre'); await p.click('language-renaissance'); await p.click('form-points'); await p.click('to-form'); await still(p); assert.ok(await p.eval('document.getElementById("form-motet").checkVisibility()'));
      await p.click('form-motet'); await still(p); assert.equal(await current(p), 'to-genre'); assert.ok(await p.eval('document.getElementById("church-mode").checkVisibility()')); assert.equal(await text(p, 'status-blocks'), 'Not used in a motet');
    });
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('the search on the Compose page', { timeout: 120000 }, async (t) => {
  const p = await openPage(FILE);
  try {
    await p.click('tab-settings'); await wait(200); await p.click('genre-none');
    await t.test('German words on an English page, and the other way round', async () => {
      await look(p, 'vorhalt'); const cards = await seen(p, '.card'); for (const id of ['43', '76', '98', '23', 'chain']) assert.ok(cards.includes(`block-sus_${id}`), cards.join()); assert.ok(!cards.includes('block-sch_monte')); assert.ok(await open(p, 'blocks')); assert.ok(!(await seen(p, '.part')).includes('section-time'));
      assert.match(await text(p, 'settings-found'), /^Found: \d+\. Everything else is hidden\.$/); assert.ok(await p.eval('document.getElementById("to-time").classList.contains("none")'));
      await look(p, 'MENUETT'); assert.deepEqual(await seen(p, '.chip'), ['genre-minuet']); await look(p, 'bourree'); assert.deepEqual(await seen(p, '#genre .chip'), ['genre-bourree']);
      await p.eval('(() => { const s = document.getElementById("ui-language"); s.value = "de"; s.dispatchEvent(new Event("change")); })()'); await wait(150);
      await look(p, 'Suspension 7-6'); assert.deepEqual(await seen(p, '.card'), ['block-sus_76']); assert.match(await text(p, 'settings-found'), /^Gefunden: \d+\. Alles andere ist ausgeblendet\.$/);
      await look(p, 'voices and hands'); assert.deepEqual(await seen(p, '.part'), ['section-hands']); assert.equal(await p.eval('document.getElementById("position").checkVisibility()'), true, 'a section found by its name is shown whole');
      await look(p, 'cudworth'); assert.match(await p.eval('document.querySelector("#body-time .in-list").innerText'), /^In dieser Liste: Cudworth-Kadenz$/);
      await p.eval('(() => { const s = document.getElementById("ui-language"); s.value = "en"; s.dispatchEvent(new Event("change")); })()'); await wait(150);
    });
    await t.test('minuet is a minuet; names come first; a key is a key', async () => {
      await look(p, 'minuet'); for (const id of ['tempo', 'block-dim_bass']) assert.ok(!await p.eval(`document.getElementById('${id}')?.checkVisibility() ?? false`), id); assert.deepEqual(await seen(p, '#genre .chip'), ['genre-minuet']);
      await look(p, 'Vorhalt'); const order = await json(p, '[...document.querySelectorAll(".sections .part, #found-later > p")].filter((n) => n.checkVisibility()).map((n) => n.id)'); assert.ok(order.indexOf('section-blocks') < order.indexOf('') && order.indexOf('') < order.indexOf('section-language'), order.join());
      for (const q of ['B-Dur', 'b dur', 'Bb major']) { await look(p, q); assert.deepEqual(await seen(p, '.card'), [], q); await p.press('Enter', 'Enter'); assert.ok(await p.eval('document.activeElement.matches(".circle .cell")'), q); }
      await p.press('Escape'); assert.deepEqual(await json(p, '[...document.querySelectorAll(".part")].map((x) => x.id.slice(8))'), IDS, 'every section is back in its place'); assert.ok(await p.eval('document.activeElement.matches(".circle .cell")'), 'the focus too');
    });
    await t.test('a very long word does not widen the page', async () => { await look(p, 'x'.repeat(200)); for (const w of [390, 1366]) { await p.size(w, 768); assert.ok(await p.eval('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), String(w)); } });
    await t.test('nothing found is said plainly', async () => { await look(p, 'xylophone'); assert.equal((await text(p, 'settings-found')).replace(/[\u2068\u2069]/g, ''), 'Nothing found for "xylophone". Try a shorter word.'); assert.deepEqual(await seen(p, '.part'), []); });
    await t.test('button, Escape and an empty field bring everything back', async () => {
      await p.press('Escape');
      for (const way of ['button', 'escape', 'empty']) {
        await p.eval('scrollTo(0, 500)'); await wait(50); await look(p, 'rondo'); assert.ok((await seen(p, '.part')).length < 13);
        if (way === 'button') await p.click('search-clear'); else if (way === 'escape') await p.press('Escape'); else await look(p, '');
        await wait(120); assert.equal((await seen(p, '.part')).length, 13, way); assert.equal(await p.eval('document.querySelectorAll(".sifted, .in-list").length + document.getElementById("settings-search").value.length'), 0); assert.ok(!await open(p, 'form'), 'folded as before'); assert.equal(await p.eval('scrollY'), 500, way);
      }
    });
    await t.test('a choice found is made, and stays in view when the rest returns', async () => {
      await look(p, 'rondo'); await p.press('Enter', 'Enter'); assert.ok(await p.eval('document.activeElement.matches("#settings-page .sections *")'));
      await p.eval('document.getElementById("form-rondo").focus()'); await p.click('form-rondo'); await wait(60); assert.deepEqual(await seen(p, '#form .style'), ['form-rondo']);
      const before = await p.eval('document.getElementById("form-rondo").getBoundingClientRect().top'); await p.press('Escape'); await wait(120);
      assert.ok(await open(p, 'form')); assert.ok(Math.abs(await p.eval('document.getElementById("form-rondo").getBoundingClientRect().top') - before) < 3);
    });
    await t.test('what belongs to another harmonic language is one press away', async () => {
      await look(p, 'omnibus'); assert.deepEqual(await seen(p, '.card'), []); assert.match(await text(p, 'settings-elsewhere'), /Romantic: \d/);
      await p.eval('document.querySelector("#settings-elsewhere button").click()'); await wait(80); assert.equal(await p.eval('partimento.state.settings.language'), 'romantic'); assert.ok((await seen(p, '.card')).includes('block-rom_omnibus'));
      await look(p, 'Palestrina'); await p.eval('document.querySelector("#settings-elsewhere button").click()'); await wait(80); assert.ok(await p.eval('document.getElementById("manner").checkVisibility()'));
      await p.click('to-seed'); await still(p); assert.equal(await p.eval('document.getElementById("settings-search").value'), '', 'the list leads out of the search'); assert.ok(await open(p, 'seed'));
    });
    await t.test('after composing the whole page is there again', async () => {
      await look(p, 'minuet'); await p.click('generate'); await p.until('document.body.dataset.page === "practice" && !document.body.classList.contains("busy")'); await p.click('tab-settings'); await wait(100);
      assert.equal(await p.eval('document.getElementById("settings-search").value'), ''); assert.equal((await seen(p, '.part')).length, 13);
    });
    await t.test('a recipe laid out from the Library ends a search and shows what it is', async () => {
      await look(p, 'rondo'); await p.click('tab-pieces'); await p.click('book-combi'); await p.eval('[...document.querySelectorAll(".recipes button")].find((b) => b.textContent === "Show the settings").click()'); await wait(150);
      assert.equal(await p.eval('document.body.dataset.page'), 'settings'); assert.equal((await seen(p, '.part')).length, 13); assert.ok(await open(p, 'ideas') && await p.eval('document.getElementById("idea").checkVisibility()')); assert.match(await p.eval('document.getElementById("status-ideas").textContent'), /^Chosen last: /);
    });
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('the Compose page on a phone: one line instead of the list', { timeout: 120000 }, async () => {
  const p = await openPage(FILE, { width: 390, height: 844, touch: true, language: 'de-DE' });
  try {
    await p.click('tab-settings'); await wait(200);
    for (const [w, h] of [[360, 740], [390, 844], [740, 360], [1024, 768], [360, 740]]) {
      await p.size(w, h); assert.ok(await p.eval('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), `${w}`);
      assert.deepEqual(await json(p, '[...document.querySelectorAll(".sections .part > header *, .side-list *, #sections-menu, .page-lead *")].filter((n) => n.checkVisibility() && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== "inline").map((n) => n.textContent)'), [], `nothing is cut off at ${w}`);
      assert.equal(await p.eval('document.getElementById("sections-menu").checkVisibility()'), w <= 960);
    }
    assert.ok(await p.eval('document.getElementById("sections").offsetHeight') <= 52); assert.ok(!await p.eval('document.getElementById("to-seed").checkVisibility()'));
    await p.click('sections-menu'); assert.equal(await p.eval('document.getElementById("sections-menu").getAttribute("aria-expanded")'), 'true'); assert.ok(await p.eval('document.getElementById("to-key").checkVisibility()'));
    await p.click('to-key'); await still(p); assert.ok(!await p.eval('document.getElementById("to-key").checkVisibility()'), 'the menu closes'); assert.match(await text(p, 'sections-menu'), /Tonart und Modulation/); const { below } = await place(p, 'key'); assert.ok(below >= 0 && below < 40, String(below));
    await p.click('sections-menu'); await p.press('Escape'); assert.equal(await p.eval('document.getElementById("sections-menu").getAttribute("aria-expanded")'), 'false');
    await p.eval('scrollTo(0, 1e6)'); await wait(100); assert.equal(await current(p), 'to-seed');
    await p.click('sections-menu'); await p.eval('document.getElementById("settings-search").focus()'); assert.ok(!await p.eval('document.getElementById("to-key").checkVisibility()'), 'the search closes the menu'); await p.click('sections-menu');
    await look(p, 'terz'); assert.ok(!await p.eval('document.getElementById("to-key").checkVisibility()')); assert.ok(await p.eval('document.documentElement.scrollWidth <= document.documentElement.clientWidth')); assert.match(await text(p, 'settings-found'), /^Gefunden/);
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
