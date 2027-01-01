// The first page: every choice leads to music or to the right place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, wait } from './browser.mjs';

const FILE = new URL('../../dist/partimento-trainer.html', import.meta.url).href;
const drawn = (p) => p.until('document.body.dataset.page === "practice" && !document.body.classList.contains("busy") && document.querySelectorAll("#practice-page .sheet g.note").length > 0');
const shown = (p, id) => p.eval(`!document.getElementById(${JSON.stringify(id)}).hidden`);

test('home: start, drills, books, going on', { timeout: 240000 }, async (t) => {
  const p = await openPage(FILE);
  try {
    await t.test('the page opens here and offers nothing to go on with yet', async () => {
      assert.equal(await p.eval('document.body.dataset.page'), 'home'); assert.ok(await shown(p, 'home-page')); assert.ok(!await shown(p, 'home-continue'));
    });
    await t.test('a way of changing the key is drilled by itself', async () => {
      await p.click('home-language-romantic'); await p.click('home-keys');
      assert.ok(await p.eval('Boolean(document.getElementById("way-aug6")) && !document.getElementById("way-fonte")'), 'only the ways of this language');
      await p.click('way-neapolitan'); await drawn(p);
      assert.ok(await p.eval('partimento.practice.exercise.blocks.some((b) => /\\/neapolitan(_|$)/.test(b.variant))'));
      assert.deepEqual(await p.eval('partimento.state.settings.modulation.means'), ['neapolitan']);
      await p.click('tab-settings'); assert.ok(await p.eval('document.getElementById("mod-means-neapolitan").checked'));
      await p.click('mod-means-neapolitan'); assert.equal(await p.eval('partimento.state.settings.modulation.means'), 'auto');
    });
    await t.test('another language brings its own ways and keys', async () => {
      await p.click('language-renaissance');
      assert.ok(await p.eval('document.getElementById("way-card-aug6").hidden && !document.getElementById("way-card-tenorclausula").hidden'));
      assert.ok(await p.eval('partimento.state.settings.modulation.targets.every((r) => ["V", "vi", "IV", "ii", "iii", "III", "v", "iv", "VI", "VII"].includes(r))'));
    });
    await t.test('a romantic piece changed to minor gets the usual keys of minor, and back', async () => {
      await p.click('language-romantic'); await p.click('mode-major'); await p.click('mode-minor');
      assert.deepEqual(await p.eval('partimento.state.settings.modulation.targets'), ['III', 'VI', 'maj', 'fII']);
      await p.click('mode-major'); assert.deepEqual(await p.eval('partimento.state.settings.modulation.targets'), ['fVI', 'fIII', 'xIII', 'vi', 'V']);
      await p.click('language-renaissance');
    });
    await t.test('a new piece, and going on after loading again', async () => {
      await p.click('tab-home'); await p.click('home-new'); await drawn(p);
      const notes = await p.eval('JSON.stringify(partimento.practice.exercise.notes)');
      await p.click('tab-home'); assert.ok(await shown(p, 'home-continue'));
      await p.eval('location.reload()'); await wait(600); await p.until('document.body.dataset.page === "home"');
      await p.click('home-continue'); await drawn(p);
      assert.equal(await p.eval('JSON.stringify(partimento.practice.exercise.notes)'), notes);
    });
    await t.test('figurations, and the next exercise is plain again', async () => {
      await p.click('tab-home'); await p.click('home-figures'); await p.click('figure-alberti'); await drawn(p);
      assert.deepEqual(await p.eval('partimento.state.view.figuration'), { manner: 'own', patterns: ['alberti'], amount: 'all', pace: 'auto', model: false, turn: 0 });
      await p.click('tab-home'); await p.click('home-new'); await drawn(p);
      assert.notDeepEqual(await p.eval('partimento.state.view.figuration.patterns'), ['alberti']);
    });
    await t.test('a dance as one choice; its parts can be looped; blocks refine it', async () => {
      await p.click('tab-home'); await p.click('home-language-romantic'); await p.click('home-genre-waltz'); await p.click('home-new'); await drawn(p);
      assert.ok((await p.eval('document.getElementById("exercise-title").textContent')).startsWith('Waltz in '));
      assert.ok(await p.eval('partimento.state.view.figuration.manner === "chopin_waltz" && partimento.practice.exercise.figuration.patterns.includes("scenes")')); // the way of playing brings the waltz bass (src/figuration/scenes.js)
      assert.equal(await p.eval('[...document.querySelectorAll(".map-form button")].map((b) => b.textContent).join("")'), 'AABA');
      assert.ok(await p.eval('document.querySelectorAll(".sheet-over .part-letter, .part-letter").length >= 4'));
      await p.eval('document.querySelectorAll(".map-form button")[2].click()');
      const middle = await p.eval('((s) => (s.end[0] / s.end[1] - s.start[0] / s.start[1]) / 3)(partimento.practice.exercise.form.sections[2])'); // four bars where the waltz has a coda, else eight
      assert.ok(middle === 4 || middle === 8, `${middle} bars`);
      assert.deepEqual(await p.eval('[document.getElementById("loop-from")?.value, document.getElementById("loop-to")?.value]'), ['17', String(16 + middle)]);
      await p.click('tab-settings'); assert.ok(await p.eval('document.getElementById("genre-waltz").checked && document.getElementById("form-song").checked'));
      await p.click('block-rom_aug6'); assert.ok(await p.eval('document.getElementById("genre-waltz").checked'));
      await p.click('form-ternary'); assert.equal(await p.eval('partimento.state.settings.form.id'), 'ternary');
      await p.click('language-baroque'); assert.ok(await p.eval('document.getElementById("genre-none").checked && document.getElementById("genre-waltz").closest("label").hidden && !document.getElementById("genre-gavotte").closest("label").hidden'));
      await p.click('genre-gavotte'); assert.deepEqual(await p.eval('[partimento.state.settings.metre, partimento.state.settings.form.id, partimento.state.view.figuration.manner, document.getElementById("view-figuration").value]'), ['2/2', 'binary', 'french', 'french']);
      await p.click('genre-none'); assert.deepEqual(await p.eval('[partimento.state.view.figuration.patterns.length, document.getElementById("view-figuration").value]'), [0, 'plain']);
      await p.click('tab-home'); await p.click('home-language-baroque'); await p.click('home-genre-any');
    });
    await t.test('the books open at the right place', async () => {
      for (const [id, book] of [['octave', 'octave'], ['melody', 'melody'], ['bach', 'bach'], ['romantic', 'romantic'], ['pieces', 'fenaroli-1'], ['combi', 'combi'], ['shelf', 'own']]) {
        await p.click('tab-home'); await p.click(`home-${id}`);
        assert.equal(await p.eval(`document.body.dataset.page + document.getElementById("book-${book}").getAttribute("aria-pressed")`), 'piecestrue', id);
      }
    });
    await t.test('nothing is wider than a phone', async () => {
      await p.click('tab-home'); await p.click('home-keys'); 
      for (const w of [360, 390, 768]) { await p.size(w, 800); assert.ok(await p.eval('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), `${w}`); }
    });
    assert.deepEqual(p.problems, []);
  } finally { await p.close(); }
});
