// A motet on the page, in a real browser. The example is opened as a saved piece; the last test needs the composer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, wait } from './browser.mjs';
import { DRAWN, openExample } from './motet-shelf.mjs';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href;
const text = (p, id) => p.eval(`document.getElementById(${JSON.stringify(id)}).textContent`);
const set = (p, id, value) => p.eval(`(() => { const s = document.getElementById(${JSON.stringify(id)}); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change')); })()`);
const S = 'partimento.state.settings', shown = (p, id) => p.eval(`document.getElementById(${JSON.stringify(id)}).checkVisibility()`);

test('motet: choice, score, practice', { timeout: 200000 }, async (t) => {
  const p = await openPage(FILE, { width: 1280, height: 900 });
  try {
    await t.test('the controls are there for motets only', async () => {
      await p.click('tab-settings'); await p.click('language-renaissance'); assert.ok(!await shown(p, 'church-mode'));
      await p.click('genre-motet'); assert.ok(await shown(p, 'church-mode') && await shown(p, 'manner'));
      assert.deepEqual(await p.eval('[...document.getElementById("manner").options].filter((o) => !o.disabled).map((o) => o.text)'), ['Palestrina', 'Early Monteverdi', 'Schütz', 'Praetorius']);
      assert.ok(await p.eval('document.querySelectorAll("#form-points ~ span .points-voice").length === 4')); assert.equal(await text(p, 'issues'), 'Motet: metre, tempo, form and voices are set. You can change all of them.');
      await set(p, 'church-mode', 'phrygian'); assert.deepEqual(await p.eval(`[${S}.motet.churchMode, ${S}.key.mode]`), ['phrygian', 'minor']); assert.match(await text(p, 'summary'), / Phrygian, motet, .*Palestrina\.$/);
      await p.click('mode-major'); assert.equal(await p.eval(`${S}.motet.churchMode`), 'auto'); assert.doesNotMatch(await text(p, 'summary'), /major|minor/);
      assert.deepEqual(await p.eval('[...document.querySelectorAll("#bars input")].filter((i) => !i.disabled).map((i) => i.value)'), ['12', '16', '24', '32']);
      await p.click('genre-pavane'); assert.ok(!await shown(p, 'church-mode')); assert.equal(await p.eval('[...document.getElementById("metre").options].some((o) => o.disabled)'), false); assert.match(await text(p, 'summary'), /major|minor/);
    });
    await t.test('a chorale can be chosen with the manner Praetorius only; it sets the church mode', async () => {
      await p.click('genre-motet'); assert.ok(!await shown(p, 'motet-tune')); await set(p, 'manner', 'praetorius'); assert.ok(await shown(p, 'motet-tune')); assert.equal(await p.eval(`'tune' in ${S}.motet`), false);
      await set(p, 'motet-tune', 'aus_tiefer_not'); assert.deepEqual(await p.eval(`[${S}.motet.tune, ${S}.key.mode, document.getElementById('church-mode').value, document.getElementById('church-mode').disabled]`), ['aus_tiefer_not', 'minor', 'phrygian', true]);
      assert.equal(await text(p, 'motet-tune-hint'), 'Melody as in Wittenberg 1524. It is in the Phrygian mode and sets the church mode.');
      await p.click('generate'); await p.until(DRAWN); await wait(500); assert.match(await text(p, 'exercise-title'), /Phrygian$/); assert.match(await p.eval('document.querySelector(".exercise-sub").textContent'), /^Chorale "Aus tiefer Not schrei ich zu dir" \(Wittenberg 1524\), lines 1 and 2, 24 bars of 2\/2, in the manner of Praetorius$/);
      await p.click('tab-settings'); await set(p, 'motet-tune', 'new'); assert.equal(await p.eval(`'tune' in ${S}.motet`), false); assert.equal(await p.eval('document.getElementById("church-mode").disabled'), false); await set(p, 'manner', 'palestrina');
    });
    await t.test('all voices with their rests, entries and labels', async () => {
      await openExample(p); assert.match(await text(p, 'exercise-title'), /D Dorian$/); assert.ok(await p.eval('document.getElementById("practice-view-realisation-full").checked'));
      const rests = await p.eval('JSON.stringify("SATB".split("").map((v) => { const n = partimento.practice.exercise.notes[v].filter((x) => !x.pitch); return [n.length, n.filter((x) => document.getElementById(x.id)?.getBoundingClientRect().width > 0).length]; }))');
      for (const [want, seen] of JSON.parse(rests)) assert.equal(seen, want); assert.equal(await p.eval('document.querySelectorAll(".entry").length'), 4);
      assert.deepEqual(await p.eval('[...document.querySelectorAll(".span span")].map((x) => x.textContent)'), ['Point 1', 'Cadence on D']); assert.doesNotMatch(await p.eval('document.getElementById("practice-page").innerText'), /D minor/);
      assert.ok(!await shown(p, 'voicing'));
    });
    await t.test('only the lowest voice is shown and played', async () => {
      await p.click('practice-view-realisation-none'); await wait(500);
      const ids = await p.eval('JSON.stringify([...document.querySelectorAll(".sheet g.note")].map((n) => n.id))'); assert.deepEqual(JSON.parse(ids), await p.eval('partimento.practice.exercise.lowest.map((n) => n.id)'));
      const heard = () => p.eval('"SATBL".split("").filter((v) => partimento.practice.player.audible(v, 21)).join("")'); assert.equal(await heard(), 'L');
      await p.press('Home'); await p.press('ArrowRight'); await p.press('ArrowRight'); assert.equal(await p.eval('partimento.practice.player.position()'), 4); assert.equal(await p.eval('document.querySelectorAll(".piano .bass").length'), 1);
      await p.click('practice-view-realisation-guide'); await wait(500); assert.ok(await p.eval('Boolean(document.getElementById("L1") && document.getElementById("S5") && !document.getElementById("A2"))'));
      await p.click('practice-view-realisation-full'); await wait(400); assert.equal(await heard(), 'SATB');
    });
    await t.test('another key, pictures, figurations, the shelf', async () => {
      await p.click('next-key'); await wait(500); assert.match(await text(p, 'exercise-title'), /A Dorian$/); assert.equal(await p.eval('partimento.practice.exercise.fifths'), 1);
      for (const id of ['tonnetz', 'fifths', 'clock', 'steps', 'lines']) { await set(p, 'practice-view-picture', id); await wait(60); if (id !== 'lines') assert.match(await text(p, 'picture-chord'), /A Dorian/); }
      assert.deepEqual(await p.eval('[...document.querySelectorAll(".figure-item")].filter((x) => !x.hidden).map((x) => x.querySelector("input").id.slice(7))'), ['turn', 'trill', 'passing', 'neighbour', 'division']); assert.ok(await p.eval('document.getElementById("figure-manner").closest(".field").hidden && document.getElementById("figure-amount-cadence").disabled'));
      await p.press('s'); await wait(200); await p.click('save-new'); await wait(500); const kept = await p.eval('JSON.stringify(JSON.parse(localStorage.getItem("partimento-trainer/pieces/v1"))[0])').then(JSON.parse);
      assert.equal(kept.about.key, 'A Dorian'); assert.ok(kept.about.tags.includes('dorian') && kept.about.tags.includes('motet')); assert.equal(kept.settings.motet.churchMode, 'dorian');
      await p.click('tab-pieces'); await p.click('book-own'); await p.click(`piece-${kept.id}`); await p.until(DRAWN); assert.match(await text(p, 'exercise-title'), /A Dorian$/);
    });
    assert.deepEqual(p.problems, []);
    await t.test('composed from the first page, and open again after loading', async () => {
      await p.click('tab-home'); await p.click('home-language-renaissance'); await p.click('home-genre-motet'); await p.click('home-new'); await p.until(DRAWN); await wait(500);
      const title = await text(p, 'exercise-title'), notes = await p.eval('JSON.stringify(partimento.practice.exercise.notes)'); assert.match(title, /^Motet in [A-G] [A-Z][a-z]+$/); assert.doesNotMatch(title, /major|minor/);
      await p.eval('location.reload()'); await wait(600); await p.until(DRAWN); assert.equal(await p.eval('JSON.stringify(partimento.practice.exercise.notes)'), notes);
      await p.click('tab-home'); assert.match(await text(p, 'home-continue'), new RegExp(title));
    });
  } finally { await p.close(); }
});
