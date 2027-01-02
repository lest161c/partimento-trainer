// The slow movement on the page: what a first visitor gets, its three levels of detail, and the way from it to a piece made of building blocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, wait } from './browser.mjs';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href;
const DRAWN = 'document.body.dataset.page === "practice" && !document.body.classList.contains("busy") && document.querySelectorAll("#practice-page .sheet g.note").length > 0';
const json = async (p, code) => JSON.parse(await p.eval(`JSON.stringify(${code})`));

test('the slow movement: first piece, detail, link, and leaving it', { timeout: 120000 }, async () => {
  const p = await openPage(FILE);
  try {
    await p.click('home-new'); await p.until(DRAWN); await wait(300);
    assert.match(await p.eval('document.getElementById("exercise-title").textContent'), /^Slow sonata movement in /);
    const count = () => p.eval('Object.values(partimento.practice.exercise.notes).flat().filter((n) => n.pitch).length'), full = await count(), key = await json(p, 'partimento.practice.exercise.key');
    await p.click('detail-frame'); await wait(400); const frame = await count(); await p.click('detail-chords'); await wait(400);
    assert.ok(frame < full); assert.equal(await p.eval('partimento.practice.exercise.sonata.detail'), 'chords'); assert.deepEqual(await json(p, 'partimento.practice.exercise.key'), key);
    await p.click('detail-full'); await wait(400); assert.equal(await count(), full);
    assert.match(await p.eval('document.getElementById("analysis").textContent'), /Theme.*Climax.*Theme again/s); // the analysis names the parts
    // the shelf keeps all three, and opens with the one that was shown
    await p.click('detail-chords'); await wait(400); const chords = await count(), shelf = async (fn) => { await p.eval('document.getElementById("save-menu").showPopover()'); await p.click(fn); await wait(500); };
    await shelf('save-new'); await p.click('tab-pieces'); await p.click('book-own'); await wait(300); await p.click(await p.eval('document.querySelector("#pieces-page [id^=piece-s]").id')); await p.until(DRAWN); await wait(500);
    assert.equal(await count(), chords); assert.ok(await p.eval('!document.querySelector(".detail").hidden && document.getElementById("detail-chords").checked'));
    await p.click('detail-full'); await wait(400); assert.equal(await count(), full);
    await p.click('tab-settings'); assert.ok(await p.eval('document.getElementById("form-sonata").checked && !document.getElementById("sonata-note").hidden'));
    await p.click('block-sus_76');
    assert.deepEqual(await json(p, '[partimento.state.settings.form.id, partimento.state.settings.blocks.map((b) => b.id), partimento.state.settings.modulation.enabled]'), ['auto', ['sus_76'], true]);
    assert.match(await p.eval('document.getElementById("issues").textContent'), /now made of building blocks/);
    await p.click('generate'); await p.until(DRAWN); await wait(300); assert.ok(await p.eval('!partimento.practice.exercise.sonata && document.querySelector(".detail").hidden'));
    await p.click('tab-settings'); await p.click('form-sonata'); await p.click('form-auto');
    assert.ok(await p.eval('partimento.state.settings.blocks.length > 0 && partimento.state.settings.modulation.enabled'));
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
