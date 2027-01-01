// Everyday use that once went wrong: the space bar after a click, links, the key of a new variant, small screens. Needs the build and Chromium.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openPage, wait } from './browser.mjs';

const file = process.env.PT_PAGE ?? fileURLToPath(new URL('../../dist/partimento-trainer.html', import.meta.url));
const chromium = (() => { try { execFileSync('chromium', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
const skip = !chromium ? 'no chromium' : !existsSync(file) ? 'run npm run build first' : false;
const url = `file://${file}`;
const J = async (p, code) => JSON.parse(await p.eval(`JSON.stringify(${code})`));
const drawn = (p) => p.until('document.body.dataset.page === "practice" && !document.body.classList.contains("busy") && document.querySelectorAll("#practice-page .sheet g.note").length > 0').then(() => wait(500));
const set = (p, id, value) => p.eval(`(() => { const s = document.getElementById(${JSON.stringify(id)}); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); })()`);
const space = (p) => p.press(' ', 'Space', ' ');
const PLAYER = 'partimento.practice.player.state', NOTES = 'partimento.practice.exercise.notes', KEY = 'partimento.practice.exercise.settings.key.tonic';
const compose = async (p, seed = '5') => { await p.click('tab-settings'); await set(p, 'seed', seed); await p.click('generate'); await drawn(p); };

test('the space bar plays after any click', { skip, timeout: 120000 }, async () => {
  const p = await openPage(url);
  try {
    await compose(p);
    for (const place of ['#new-variant', '#next-key', '.map-blocks button', '.segment:has(#practice-view-realisation-full)', '#play-speed', '#reveal']) {
      await p.mouse(place); await wait(200); await drawn(p);
      const before = await J(p, NOTES), loop = await p.eval('document.getElementById("loop").textContent');
      await space(p); await p.until(`${PLAYER} !== "stopped" && ${PLAYER} !== "paused"`, 5000).catch(() => assert.fail(`no playing after a click on ${place}`));
      assert.deepEqual(await J(p, NOTES), before, place);
      assert.equal(await p.eval('document.getElementById("loop").textContent'), loop, place);
      await space(p); await wait(100); assert.equal(await p.eval(PLAYER), 'paused', place);
    }
    // with the keyboard the focused button is pressed as usual
    await p.press('Tab'); await p.eval('document.getElementById("next-key").focus()');
    const key = await p.eval(KEY);
    await space(p); await wait(400);
    assert.notEqual(await p.eval(KEY), key);
    // a changed tempo keeps the count-in
    await p.press('Home'); await p.click('play'); await p.until(`${PLAYER} === "counting"`); await wait(150); await set(p, 'play-speed', '0.9'); await wait(100);
    assert.equal(await p.eval(PLAYER), 'counting');
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('links, reload and new variants keep what is on the page', { skip, timeout: 120000 }, async () => {
  const p = await openPage(url);
  try {
    await p.click('tab-settings'); await p.click('mode-major'); await set(p, 'tonic', 'C'); await compose(p); // a first visit begins in any easy key
    await p.click('next-key'); await wait(400); const moved = await p.eval(KEY); assert.equal(moved, 'G');
    await p.click('new-variant'); await drawn(p);
    assert.equal(await p.eval(KEY), moved, 'a new variant stays in the key');
    if (await p.eval('document.getElementById("voicing").options.length') > 1) { await set(p, 'voicing', '1'); await wait(400); }
    const shown = await J(p, NOTES), chosen = await p.eval('document.getElementById("voicing").value');
    await p.click('tab-settings'); await set(p, 'tonic', 'E'); await p.click('tab-practice'); await wait(500);
    assert.equal(await p.eval('document.getElementById("changed").hidden'), false);
    await p.eval('Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.copied = t; } } })'); await p.click('share'); await wait(200);
    const link = await p.eval('window.copied');
    await p.goto('about:blank'); await p.goto(link); await drawn(p);
    assert.deepEqual(await J(p, NOTES), shown, 'the link gives the shown exercise');
    assert.equal(await p.eval('document.getElementById("voicing").value'), chosen);
    await compose(p, '6');
    const other = await J(p, NOTES);
    assert.notDeepEqual(other, shown);
    await p.eval(`location.hash = ${JSON.stringify(link.slice(link.indexOf('#')))}`); await wait(800); await drawn(p);
    assert.deepEqual(await J(p, NOTES), shown, 'a link pasted into the open page is followed');
    await p.goto('about:blank'); await p.goto(`${url}#s=%%%`); await wait(300);
    assert.match(await p.eval('document.getElementById("toast").textContent'), /link was damaged/);
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('small screens: nothing sticks out and the score has room', { skip, timeout: 180000 }, async () => {
  const p = await openPage(url, { width: 390, height: 844, touch: true });
  const wide = () => p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  const box = (sel) => J(p, `(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, height: b.height }; })()`);
  try {
    await p.size(360, 740); assert.ok(await wide() <= 0, 'settings at 360 px');
    await p.click('tab-settings'); await p.click('form-sonata'); await compose(p); // the first piece: its level of detail has a switch of its own
    assert.ok(await wide() <= 0, 'slow movement at 360 px'); assert.ok((await box('.detail')).height > 30); assert.ok((await box('.detail')).right <= 360);
    await p.click('tab-settings'); await p.click('form-auto');
    await p.eval('document.getElementById("bars-32").click()'); await compose(p);
    for (const [w, h] of [[360, 740], [390, 844]]) {
      await p.size(w, h); await wait(500);
      assert.ok(await wide() <= 0, `practice at ${w} px`);
      const score = await box('.score-frame'), choice = await box('#practice-view-realisation');
      assert.ok(score.height >= 190 && score.top >= 0); assert.ok(choice.bottom <= h && choice.top >= score.bottom, `realisation in sight at ${w}`);
      for (const id of ['#transpose', '#voicing']) assert.ok((await box(id)).height > 30, `${id} at ${w}`);
      // the loop frame stands over its bars
      await set(p, 'loop-from', '9'); await set(p, 'loop-to', '10'); await wait(200);
      const frame = await box('.map-loop'), a = await box('.map-bars button:nth-child(9)'), b = await box('.map-bars button:nth-child(10)');
      assert.ok(Math.abs(frame.left - a.left) < 3 && Math.abs(frame.right - b.right) < 3, `loop frame at ${w}`);
      await p.click('export'); await wait(200); const menu = await box('#export-menu'); assert.ok(menu.left >= 0 && menu.right <= w && menu.bottom <= h, `export menu at ${w}`); await p.press('Escape');
    }
    await p.size(844, 390); await wait(500);
    assert.ok(await wide() <= 0); assert.ok((await box('.score-frame')).height >= 170, `score held sideways ${(await box('.score-frame')).height}`);
    assert.ok((await box('.transport')).bottom <= 390);
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('covered bars show no ledger lines, exports say what they hold, a lost wish is named', { skip, timeout: 120000 }, async () => {
  const p = await openPage(url);
  try {
    await p.eval('partimento.state.settings.key = { tonic: "C", mode: "major" }'); await set(p, 'preset', 'galant_schemata'); await compose(p, '11');
    assert.equal(await p.eval('partimento.practice.exercise.voices.length'), 3, 'a preset has the voices of its style');
    await p.click('practice-view-realisation-full'); await p.eval('document.getElementById("practice-play-reveal").click()'); await wait(500);
    assert.ok(await p.eval('[...document.querySelectorAll(".sheet .veiled > .staff:first-of-type .ledgerLines")].every((l) => getComputedStyle(l).opacity === "0")'));
    const names = await J(p, '(() => { const out = [], old = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { out.push(this.download); }; for (const i of ["download-musicxml", "download-musicxml-guide", "download-musicxml-none"]) document.getElementById(i).click(); HTMLAnchorElement.prototype.click = old; return out; })()').catch(() => null);
    assert.equal(new Set(names).size, 3);
    await p.click('tab-settings');
    await p.eval('document.getElementById("style-learned").click(); document.getElementById("blocks-none").click(); document.getElementById("bars-8").click(); document.getElementById("block-imitation").click(); document.getElementById("block-sus_chain").click()');
    await compose(p, '3');
    if (await p.eval('partimento.practice.exercise.keys.length') === 1) assert.match(await p.eval('document.querySelector(".exercise-sub").textContent'), /stays in one key/);
    await p.click('tab-settings'); await set(p, 'preset', 'siciliana_minor');
    assert.match(await p.eval('document.getElementById("issues").textContent'), /key is now C minor/);
    await set(p, 'preset', 'three_cadences'); assert.equal(await p.eval('partimento.state.settings.key.mode'), 'major');
    await set(p, 'tempo', '500'); assert.match(await p.eval('document.getElementById("issues").textContent'), /30 to 200/);
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('a long search can be cancelled and leaves the exercise alone; Ctrl+Enter composes; keys before the first exercise do nothing', { skip, timeout: 120000 }, async () => {
  const p = await openPage(url);
  try {
    await p.eval('partimento.practice.key({ key: "k", preventDefault() {} })'); await p.click('tab-settings');
    await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', modifiers: 2 }); await drawn(p);
    const before = await J(p, NOTES);
    // E flat minor calls its relative key G flat, and so does the circle
    await p.click('tab-settings'); await p.click('form-auto'); await p.click('mode-minor'); await set(p, 'tonic', 'Eb');
    assert.ok(await p.eval('[...document.querySelectorAll(".cell.major.visited text")].some((t) => t.textContent === "G♭")'));
    await p.eval('document.getElementById("generate").click(); document.getElementById("cancel").click()'); await wait(300);
    assert.match(await p.eval('document.getElementById("issues").textContent'), /cancelled/);
    assert.deepEqual(await J(p, NOTES), before);
    await p.click('generate'); await drawn(p);
    assert.equal(await p.eval(KEY), 'Eb', 'composing works again after cancelling');
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});

test('harmonic language: blocks, styles and last cadences follow it, and coming back restores the choice', { skip, timeout: 180000 }, async () => {
  const p = await openPage(url);
  const cards = () => J(p, '[...document.querySelectorAll(".card")].filter((c) => c.getClientRects().length).map((c) => c.querySelector("input").id.replace("block-", ""))');
  const chosen = () => J(p, 'partimento.state.settings.blocks.map((b) => b.id)');
  try {
    await p.click('tab-settings'); await p.click('blocks-none'); await p.click('block-sch_prinner');
    assert.ok(!(await cards()).some((id) => /^(ren|rom|imp)_/.test(id)));
    for (const [language, own, foreign, style] of [['renaissance', 'ren_tenor', 'sch_prinner', 'ren_motet'], ['romantic', 'rom_omnibus', 'imp_triads', 'rom_song'], ['impressionist', 'imp_triads', 'ro_up', 'imp_prelude']]) {
      await p.click(`language-${language}`); await wait(150);
      const seen = await cards();
      assert.ok(seen.includes(own) && !seen.includes(foreign), language);
      assert.ok((await chosen()).every((id) => seen.includes(id)));
      assert.equal(await p.eval('partimento.state.settings.style'), style);
      await compose(p, '4');
      assert.equal(await p.eval('partimento.practice.exercise.settings.language'), language);
      await p.click('tab-settings');
    }
    await p.click('language-baroque'); await wait(150);
    assert.deepEqual(await chosen(), ['sch_prinner']);
    await set(p, 'preset', 'ren_grounds'); assert.ok(await p.eval('document.getElementById("language-renaissance").checked'));
    await set(p, 'preset', 'three_cadences'); assert.ok(await p.eval('document.getElementById("language-baroque").checked'));
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
